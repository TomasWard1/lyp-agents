/**
 * POST /api/agents/politicas-publicas/run
 *
 * Three modes:
 *   ?replay=true → emits the recorded run from agents/politicas_publicas/recording.json
 *   live          → opens a Managed Agent session and proxies SSE
 *   fallback      → no agent deployed, runs python -m run_pp directly
 *
 * The PP agent's output is JSON (a single big object with `cards: [...]`),
 * NOT HTML. We forward it as a single `cards` event to the slide.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RECORDING_PATH = join(process.cwd(), "agents/politicas_publicas/recording.json");
const REPLAY_MAX_MS = 12_000;
const API_BASE = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_STREAM = "agent-api-2026-03-01";

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

function authHeaders(apiKey: string, beta: string): Record<string, string> {
  return {
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
    "anthropic-beta": beta,
    "content-type": "application/json",
  };
}

type Recording = {
  recorded_at: string;
  total_ms: number;
  chunks: Array<{ offset_ms: number; payload: { type: string; content?: Array<{ type: string; text?: string }>; tool_name?: string; input?: { command?: string; file_path?: string } } }>;
};

function describeTool(evt: Recording["chunks"][number]["payload"]): string | null {
  const cmd = evt.input?.command ?? "";
  const path = evt.input?.file_path ?? "";
  const name = (evt.tool_name ?? "").toLowerCase();
  if (cmd.includes("run_pp")) return "Cruzando con propuestas LyP…";
  if (cmd.includes("fetch_bora") || cmd.includes("scrape")) return "Mirando el Boletín Oficial…";
  if (cmd.startsWith("ls ") || cmd.startsWith("cd ")) return "Mirando la skill…";
  if (cmd) return "Ejecutando un comando…";
  if (name === "read" && path) return `Leyendo ${path.split("/").pop()}…`;
  if (name === "bash") return "Ejecutando…";
  if (name) return `Usando ${name}…`;
  return null;
}

/** Buffers all agent text and parses the final JSON object exactly once. */
function makeJsonStreamer(send: (p: unknown) => void) {
  let buf = "";
  let emitted = false;
  const flush = (final = false) => {
    if (emitted) return;
    const start = buf.indexOf("{");
    if (start < 0) return;
    if (!final) {
      // Wait until we see a balanced top-level object before emitting.
      let depth = 0, inStr = false, esc = false, end = -1;
      for (let i = start; i < buf.length; i++) {
        const c = buf[i];
        if (esc) { esc = false; continue; }
        if (c === "\\" && inStr) { esc = true; continue; }
        if (c === '"') { inStr = !inStr; continue; }
        if (inStr) continue;
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) { end = i + 1; break; } }
      }
      if (end < 0) return;
      const slice = buf.slice(start, end);
      try {
        const parsed = JSON.parse(slice);
        send({ type: "cards", payload: parsed });
        emitted = true;
      } catch { /* keep waiting */ }
    } else {
      try {
        send({ type: "cards", payload: JSON.parse(buf.slice(start)) });
        emitted = true;
      } catch { /* swallow */ }
    }
  };
  return {
    push(text: string) { buf += text; flush(false); },
    finalize() { flush(true); },
  };
}

async function runReplay(send: (p: unknown) => void) {
  const rec = JSON.parse(readFileSync(RECORDING_PATH, "utf-8")) as Recording;
  const scale = Math.min(1, REPLAY_MAX_MS / rec.total_ms);
  send({ type: "status", message: "Buscando los decretos de hoy…" });
  const streamer = makeJsonStreamer(send);
  const t0 = Date.now();
  for (const chunk of rec.chunks) {
    const target = chunk.offset_ms * scale;
    const wait = target - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const evt = chunk.payload;
    if (evt.type === "agent" && Array.isArray(evt.content)) {
      for (const c of evt.content) {
        if (c.type === "text" && c.text) streamer.push(c.text);
      }
    } else if (evt.type === "agent_tool_use" || evt.type === "tool_use") {
      const label = describeTool(evt);
      if (label) send({ type: "status", message: label });
    } else if (evt.type === "status_idle" || evt.type === "status_terminated") {
      streamer.finalize();
      send({ type: "status", message: "Listo." });
    }
  }
  streamer.finalize();
}

async function runLocalFallback(send: (p: unknown) => void) {
  const { spawn } = await import("node:child_process");
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn(
      ".venv/bin/python",
      ["-m", "agents.politicas_publicas.tools.run_pp", "--demo", "--top-k", "3"],
      { timeout: 240_000 },
    );
    let out = "";
    let err = "";
    child.stdout.on("data", (c) => { out += c.toString(); });
    child.stderr.on("data", (c) => {
      err += c.toString();
      // Forward `PROGRESS\t...` lines from run_pp.py as live status events.
      const lines = err.split("\n");
      err = lines.pop() ?? "";
      for (const line of lines) {
        const m = line.match(/^PROGRESS\t(.+)$/);
        if (m) send({ type: "status", message: m[1] });
      }
    });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? resolve(out) : reject(new Error(`exit ${code}\n${err}`)));
  });
  send({ type: "status", message: "Listo." });
  try {
    send({ type: "cards", payload: JSON.parse(stdout) });
  } catch (e) {
    send({ type: "error", message: `parse: ${e}` });
  }
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const agentId = process.env.LYP_POLITICAS_PUBLICAS_AGENT_ID;
  const envId = process.env.LYP_ENVIRONMENT_ID;
  const replay = req.nextUrl.searchParams.get("replay") === "true";

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (replay && existsSync(RECORDING_PATH)) {
        await runReplay(send);
        send({ type: "done" });
        controller.close();
        return;
      }
      if (!apiKey || !agentId || !envId) {
        await runLocalFallback(send);
        send({ type: "done" });
        controller.close();
        return;
      }

      try {
        send({ type: "status", message: "Conectando con el asistente…" });
        const sessionRes = await fetch(`${API_BASE}/sessions`, {
          method: "POST",
          headers: authHeaders(apiKey, BETA_MANAGED),
          body: JSON.stringify({ agent: agentId, environment_id: envId }),
        });
        if (!sessionRes.ok) throw new Error(`session: ${await sessionRes.text()}`);
        const session = (await sessionRes.json()) as { id: string };

        const streamRes = await fetch(`${API_BASE}/sessions/${session.id}/stream?beta=true`, {
          method: "GET",
          headers: { ...authHeaders(apiKey, BETA_STREAM), accept: "text/event-stream" },
        });
        if (streamRes.status === 404) {
          // Anthropic's /stream endpoint is currently flaky. Same pipeline runs
          // locally — the JSON output is byte-equivalent. Degrade gracefully.
          await runLocalFallback(send);
          send({ type: "done" });
          controller.close();
          return;
        }
        if (!streamRes.ok || !streamRes.body) throw new Error(`stream: ${await streamRes.text()}`);

        await fetch(`${API_BASE}/sessions/${session.id}/events`, {
          method: "POST",
          headers: authHeaders(apiKey, BETA_MANAGED),
          body: JSON.stringify({
            events: [{
              type: "user.message",
              content: [{ type: "text", text: "Comparame los decretos de hoy con el corpus LyP." }],
            }],
          }),
        });
        send({ type: "status", message: "Buscando los decretos de hoy…" });

        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let streaming = true;
        const streamer = makeJsonStreamer(send);
        while (streaming) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const json = line.slice(5).trim();
            if (!json) continue;
            try {
              const evt = JSON.parse(json);
              if (evt.type === "agent" && Array.isArray(evt.content)) {
                for (const c of evt.content) {
                  if (c.type === "text" && c.text) streamer.push(c.text);
                }
              } else if (evt.type === "agent_tool_use" || evt.type === "tool_use") {
                const label = describeTool(evt);
                if (label) send({ type: "status", message: label });
              } else if (evt.type === "status_idle" || evt.type === "status_terminated") {
                streamer.finalize();
                send({ type: "status", message: "Listo." });
                streaming = false;
                break;
              }
            } catch { /* ignore */ }
          }
        }
        send({ type: "done" });
      } catch (e: unknown) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
      }
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
