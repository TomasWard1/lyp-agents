/**
 * Run the Comunicación agent live and save the FINAL JSON to cached_demo.json.
 *
 * Different from capture-run.ts (Economía) which saves the raw event stream:
 * here we extract just the agent's final structured output (the JSON it
 * emits as its last message), so the slide demo replays real captured data.
 *
 * Usage:
 *   tsx scripts/capture-run-com.ts ["prompt override"]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_STREAM = "agent-api-2026-03-01";
const CACHE_PATH = resolve(ROOT, "agents/comunicacion/cached_demo.json");

function loadDotenv(): void {
  const path = resolve(ROOT, ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function extractJson(text: string): unknown | null {
  // Brace-balanced scan: find the largest top-level {...} block.
  let depth = 0;
  let start = -1;
  let best = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start >= 0) {
        const candidate = text.slice(start, i + 1);
        if (candidate.length > best.length) best = candidate;
      }
    }
  }
  if (!best) return null;
  try { return JSON.parse(best); } catch { return null; }
}

async function main() {
  loadDotenv();
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const agentId = process.env.LYP_COMUNICACION_AGENT_ID;
  const envId = process.env.LYP_ENVIRONMENT_ID;
  if (!apiKey || !agentId || !envId) throw new Error("Missing env vars in .env.local");

  const today = new Date().toISOString().slice(0, 10);
  const prompt =
    process.argv[2] ||
    `Hacé el monitoreo de menciones para los últimos 7 días (incluyendo hoy ${today}). Recorré los medios de medios_argentinos.json buscando menciones reales de Fundación Libertad y Progreso (LyP) y sus voceros (Etchebarne, Solanet, Abram, Fernández). Sólo URLs reales — verificá con fetch_url.py que existan antes de incluirlas. Si una nota no abre, descartala. Devolveme el JSON estructurado según el formato del SKILL.md.`;

  const t0 = Date.now();
  const log = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(7)}s] ${m}`);

  log("→ creating session");
  const sessRes = await fetch(`${API}/sessions`, {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_MANAGED, "content-type": "application/json" },
    body: JSON.stringify({ agent: agentId, environment_id: envId }),
  });
  if (!sessRes.ok) throw new Error(`session: ${await sessRes.text()}`);
  const session = (await sessRes.json()) as { id: string };
  log(`  ${session.id}`);

  log("→ opening stream");
  const stream = await fetch(`${API}/sessions/${session.id}/stream?beta=true`, {
    method: "GET",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_STREAM, accept: "text/event-stream" },
  });
  if (!stream.ok || !stream.body) throw new Error(`stream: ${await stream.text()}`);

  log("→ sending prompt");
  await fetch(`${API}/sessions/${session.id}/events`, {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_MANAGED, "content-type": "application/json" },
    body: JSON.stringify({ events: [{ type: "user.message", content: [{ type: "text", text: prompt }] }] }),
  });

  log("→ recording (este agente puede tardar 5-10min escaneando 8 medios)");
  const reader = stream.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let done = false;
  let toolCalls = 0;
  let agentMessages: string[] = [];

  while (!done) {
    const r = await reader.read();
    if (r.done) break;
    buf += decoder.decode(r.value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const json = line.slice(5).trim();
      if (!json) continue;
      try {
        const evt = JSON.parse(json);
        const t = evt.type ?? "";
        if (t === "agent_tool_use") {
          toolCalls++;
          const cmd = (evt.input?.command ?? evt.tool ?? "").toString();
          if (cmd) log(`  tool#${toolCalls}: ${cmd.slice(0, 90)}`);
        }
        if (t === "agent" || t === "agent.message") {
          // Final agent text — accumulate until session.idle.
          const content = evt.content ?? evt.message?.content ?? [];
          if (Array.isArray(content)) {
            for (const block of content) {
              if (block?.type === "text" && block.text) agentMessages.push(block.text);
            }
          } else if (typeof content === "string") {
            agentMessages.push(content);
          }
        }
        if (t === "status_idle" || t === "status_terminated") {
          done = true;
          log(`  done — ${toolCalls} tool calls, ${agentMessages.length} agent messages`);
        }
      } catch { /* ignore malformed */ }
    }
  }

  const fullText = agentMessages.join("\n\n");
  log(`→ extracting JSON from ${fullText.length} chars`);
  const parsed = extractJson(fullText);
  if (!parsed) {
    const dump = resolve(ROOT, "agents/comunicacion/last-run-raw.txt");
    writeFileSync(dump, fullText);
    throw new Error(`no JSON found in agent output. Raw saved → ${dump}`);
  }

  writeFileSync(CACHE_PATH, JSON.stringify(parsed, null, 2));
  const totalMs = Date.now() - t0;
  log(`✓ saved → ${CACHE_PATH} (run total ${(totalMs / 1000).toFixed(0)}s)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
