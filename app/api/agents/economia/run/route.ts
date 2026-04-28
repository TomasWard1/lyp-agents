/**
 * POST /api/agents/economia/run
 *
 * Three modes, in priority order:
 *   1. ?replay=true  → emits a recorded run from agents/economia/recording.json
 *      with realistic timing (capped at REPLAY_MAX_MS to stay snappy).
 *      Use this for the workshop demo.
 *   2. live          → opens a real Managed Agent session and proxies SSE.
 *   3. fallback      → no agent deployed, runs Python tools locally.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RECORDING_PATH = join(process.cwd(), "agents/economia/recording.json");
const REPLAY_MAX_MS = 10_000; // Compress real run (3-4 min) into 10s for the demo.

const API_BASE = "https://api.anthropic.com/v1";
// Quirk: sessions create/events use `managed-agents-*`, but the SSE stream
// endpoint (`/sessions/{id}/stream`) requires the older `agent-api-*` header.
// Combining both in one request is rejected — keep them separate per endpoint.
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

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const agentId = process.env.LYP_ECONOMIA_AGENT_ID;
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
        send({ type: "status", message: "Buscando los datos de hoy…" });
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
        if (!sessionRes.ok) throw new Error(`session create ${sessionRes.status}: ${await sessionRes.text()}`);
        const session = (await sessionRes.json()) as { id: string };

        // Open the stream FIRST (race-condition: only events after open are delivered).
        const streamRes = await fetch(`${API_BASE}/sessions/${session.id}/stream?beta=true`, {
          method: "GET",
          headers: { ...authHeaders(apiKey, BETA_STREAM), accept: "text/event-stream" },
        });
        if (!streamRes.ok || !streamRes.body) {
          throw new Error(`stream ${streamRes.status}: ${await streamRes.text()}`);
        }

        // Now send the user message
        const sendRes = await fetch(`${API_BASE}/sessions/${session.id}/events`, {
          method: "POST",
          headers: authHeaders(apiKey, BETA_MANAGED),
          body: JSON.stringify({
            events: [
              {
                type: "user.message",
                content: [
                  {
                    type: "text",
                    text: "Recolectá los datos de hoy y entregame el borrador de gacetilla en HTML.",
                  },
                ],
              },
            ],
          }),
        });
        if (!sendRes.ok) throw new Error(`event send ${sendRes.status}: ${await sendRes.text()}`);
        send({ type: "status", message: "Buscando los datos de hoy…" });

        // SSE event-type mapping (short forms used by the stream endpoint —
        // distinct from the dotted names returned by the events list endpoint):
        //   "agent"          -> agent message / thinking content
        //   "user"           -> user echo
        //   "tool_use"       -> agent invoking a built-in tool
        //   "tool_result"    -> tool result block
        //   "model_request_start"/"_end" -> internal spans
        //   "status_running"/"status_idle"/"status_terminated" -> session state
        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let streaming = true;
        const streamer = makeArticleStreamer(send);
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
                send({ type: "status", message: "Listo. Borrador armado." });
                streaming = false;
                break;
              }
            } catch {
              /* ignore */
            }
          }
        }
        send({ type: "done" });
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        send({ type: "error", message });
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

type AgentEvent = {
  type: string;
  content?: Array<{ type: string; text?: string }>;
  tool_name?: string;
  input?: { command?: string; file_path?: string };
};
type ReplayChunk = { offset_ms: number; payload: AgentEvent };
type Recording = { recorded_at: string; total_ms: number; chunks: ReplayChunk[] };

/** Buffers agent text and emits HTML chunks while balancing <article> nesting.
 * Necessary because the gacetilla wraps inner <article class="kpi"> elements,
 * so a naïve indexOf("</article>") would terminate at the first KPI close. */
function makeArticleStreamer(send: (p: unknown) => void) {
  let buf = "";
  let started = false;
  let ended = false;
  let cursor = 0;
  const opens = /<article[\s>]/g;
  const closes = /<\/article>/g;

  const flush = (isFinal = false) => {
    if (ended) return;
    if (!started) {
      const i = buf.indexOf("<article");
      if (i === -1) return;
      buf = buf.slice(i);
      cursor = 0;
      started = true;
    }
    // Walk from cursor forward, tracking <article> nesting depth from start.
    // (We re-scan from buf[0] each time — small cost, simpler code.)
    let depth = 0;
    let endAt = -1;
    const re = /<article[\s>]|<\/article>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(buf))) {
      if (m[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) { endAt = m.index + m[0].length; break; }
      } else {
        depth += 1;
      }
    }
    if (endAt !== -1) {
      send({ type: "html_chunk", content: buf.slice(cursor, endAt) });
      buf = "";
      cursor = 0;
      ended = true;
      return;
    }
    if (isFinal) {
      send({ type: "html_chunk", content: buf.slice(cursor) });
      ended = true;
      return;
    }
    // Progressive: emit up to (length - 24) to avoid splitting tags.
    const safe = Math.max(cursor, buf.length - 24);
    if (safe > cursor) {
      send({ type: "html_chunk", content: buf.slice(cursor, safe) });
      cursor = safe;
    }
    void opens; void closes; // appease linters; reserved for future use
  };

  return {
    push(text: string) { buf += text; flush(false); },
    finalize() { flush(true); },
  };
}

/** Translate tool invocations into Spanish status updates the audience can read. */
function describeTool(evt: AgentEvent): string | null {
  const name = (evt.tool_name ?? "").toLowerCase();
  const cmd = evt.input?.command ?? "";
  const path = evt.input?.file_path ?? "";
  if (cmd.includes("run_bcra")) return "Consultando Banco Central…";
  if (cmd.includes("run_indec")) return "Consultando INDEC…";
  if (cmd.includes("run_sepa")) return "Mirando precios de supermercado…";
  if (cmd.includes("run_tesoro")) return "Buscando licitaciones del Tesoro…";
  if (cmd.includes("detect_anomalies")) return "Detectando movimientos raros…";
  if (cmd.startsWith("ls ") || cmd.startsWith("cd ")) return "Mirando qué herramientas hay…";
  if (cmd) return "Ejecutando un script…";
  if (name === "read" && path) return `Leyendo ${path.split("/").pop()}…`;
  if (name === "bash") return "Ejecutando un comando…";
  if (name) return `Usando ${name}…`;
  return null;
}

async function runReplay(send: (p: unknown) => void) {
  const rec = JSON.parse(readFileSync(RECORDING_PATH, "utf-8")) as Recording;
  const scale = Math.min(1, REPLAY_MAX_MS / rec.total_ms);
  send({ type: "status", message: "Buscando los datos de hoy…" });

  const streamer = makeArticleStreamer(send);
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
      send({ type: "status", message: "Listo. Borrador armado." });
    }
  }
  streamer.finalize();
}

function spawnPython(mod: string, timeoutMs = 30_000): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    import("node:child_process").then(({ execFile }) => {
      execFile(
        ".venv/bin/python",
        ["-m", mod],
        { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err) reject(err);
          else resolve({ stdout, stderr });
        },
      );
    });
  });
}

async function runLocalFallback(send: (p: unknown) => void) {
  const tools = [
    { name: "Banco Central", mod: "agents.economia.tools.run_bcra", timeoutMs: 30_000 },
    { name: "INDEC", mod: "agents.economia.tools.run_indec", timeoutMs: 30_000 },
    { name: "Precios de supermercado", mod: "agents.economia.tools.run_sepa", timeoutMs: 240_000 },
    { name: "Tesoro", mod: "agents.economia.tools.run_tesoro", timeoutMs: 30_000 },
  ];
  const collected: Record<string, unknown> = {};
  for (const t of tools) {
    send({ type: "status", message: `Consultando ${t.name}…` });
    try {
      const { stdout } = await spawnPython(t.mod, t.timeoutMs);
      const key = t.mod.split(".").pop()!.replace("run_", "");
      collected[key] = JSON.parse(stdout);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      send({ type: "status", message: `No se pudo leer ${t.name} (${msg.slice(0, 80)})` });
    }
  }
  send({ type: "status", message: "Listo. Borrador armado." });
  send({ type: "html_chunk", content: renderFallbackGacetilla(collected) });
}

type SepaMover = { productos_descripcion: string; precio_hoy: number; precio_ayer: number; var_pct: number };
type SepaSummary = { top_subas?: SepaMover[]; top_bajas?: SepaMover[]; productos_comparados?: number };

function renderFallbackGacetilla(data: Record<string, unknown>): string {
  const bcra = (data.bcra ?? {}) as Record<string, { valor: number; fecha: string }>;
  const indec = (data.indec ?? {}) as { ipc?: { ultimo_valor: number; ultimo_periodo: string; var_mensual_pct: number } };
  const sepa = (data.sepa ?? {}) as SepaSummary;
  const ipc = indec.ipc;
  const reservas = bcra.reservas_internacionales_musd;
  const tcm = bcra.tipo_cambio_minorista_ars;

  const fmt = (n: number, d = 2) => n.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtSign = (n: number) => `${n >= 0 ? "+" : ""}${fmt(n, 1)}%`;
  const sepaRow = (m: SepaMover) =>
    `<tr><td>${m.productos_descripcion}</td><td>$${fmt(m.precio_ayer, 2)}</td><td>$${fmt(m.precio_hoy, 2)}</td><td><strong>${fmtSign(m.var_pct)}</strong></td></tr>`;
  const sepaSection =
    sepa.top_subas?.length || sepa.top_bajas?.length
      ? `
  <section class="sepa">
    <h2>Movimientos de precios minoristas (SEPA)</h2>
    <p>Comparativa día contra día sobre ${sepa.productos_comparados ?? 0} productos.</p>
    <h3>Top subas</h3>
    <table><thead><tr><th>Producto</th><th>Ayer</th><th>Hoy</th><th>Variación</th></tr></thead><tbody>
      ${(sepa.top_subas ?? []).map(sepaRow).join("")}
    </tbody></table>
    <h3>Top bajas</h3>
    <table><thead><tr><th>Producto</th><th>Ayer</th><th>Hoy</th><th>Variación</th></tr></thead><tbody>
      ${(sepa.top_bajas ?? []).map(sepaRow).join("")}
    </tbody></table>
  </section>`
      : "";

  return `
<article class="gacetilla">
  <header>
    <p class="kicker">INFORME ARGENTINA — ${new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })}</p>
    <h1>El pulso de la semana: precios, reservas y mercado de pesos</h1>
  </header>
  <section class="numeros">
    <h2>Los números de la semana</h2>
    <ul>
      ${ipc ? `<li><strong>${fmtSign(ipc.var_mensual_pct)}</strong> IPC nivel general <em>(${ipc.ultimo_periodo})</em></li>` : ""}
      ${reservas ? `<li><strong>USD ${fmt(reservas.valor, 0)} M</strong> Reservas BCRA <em>(${reservas.fecha})</em></li>` : ""}
      ${tcm ? `<li><strong>$ ${fmt(tcm.valor, 2)}</strong> T.C. minorista <em>(${tcm.fecha})</em></li>` : ""}
    </ul>
  </section>
  ${sepaSection}
  <section class="resumen">
    <h2>El resumen de la semana</h2>
    <h3>Borrador en modo local</h3>
    <p>Fallback estático con datos reales. Una vez deployado el Managed Agent este texto lo redacta Claude.</p>
  </section>
  <footer><p class="fuente">Fuente: Libertad y Progreso en base a BCRA, INDEC y SEPA.</p></footer>
</article>
  `.trim();
}
