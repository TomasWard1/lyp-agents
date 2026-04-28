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
const REPLAY_MAX_MS = 60_000; // Compress real run (3-4 min) into 60s for the demo.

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
        send({
          type: "status",
          message: "[modo local] Sin agent deployeado. Corriendo runners Python directamente...",
        });
        await runLocalFallback(send);
        send({ type: "done" });
        controller.close();
        return;
      }

      try {
        send({ type: "status", message: "→ creando sesión..." });
        const sessionRes = await fetch(`${API_BASE}/sessions`, {
          method: "POST",
          headers: authHeaders(apiKey, BETA_MANAGED),
          body: JSON.stringify({ agent: agentId, environment_id: envId }),
        });
        if (!sessionRes.ok) throw new Error(`session create ${sessionRes.status}: ${await sessionRes.text()}`);
        const session = (await sessionRes.json()) as { id: string };
        send({ type: "status", message: `  session ${session.id}` });

        // Open the stream FIRST (race-condition: only events after open are delivered).
        send({ type: "status", message: "→ abriendo stream..." });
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
        send({ type: "status", message: "→ agente ejecutando..." });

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
        // Strip everything emitted before the first `<article` and after `</article>` —
        // the agent sometimes prepends a preamble or wraps in code fences. We
        // accumulate text chunks, find the article boundary, and only forward
        // what's strictly inside.
        let textAccum = "";
        let articleStarted = false;
        let articleEnded = false;
        const flushArticleSlice = () => {
          if (articleEnded) return;
          if (!articleStarted) {
            const idx = textAccum.indexOf("<article");
            if (idx === -1) return;
            textAccum = textAccum.slice(idx);
            articleStarted = true;
          }
          const endIdx = textAccum.indexOf("</article>");
          if (endIdx !== -1) {
            const final = textAccum.slice(0, endIdx + "</article>".length);
            textAccum = "";
            articleEnded = true;
            send({ type: "html_chunk", content: final });
            return;
          }
          // Hold back the last 16 chars in case </article> straddles a chunk boundary.
          const safeLen = Math.max(0, textAccum.length - 16);
          if (safeLen > 0) {
            send({ type: "html_chunk", content: textAccum.slice(0, safeLen) });
            textAccum = textAccum.slice(safeLen);
          }
        };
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
                  if (c.type === "text" && c.text) {
                    textAccum += c.text;
                    flushArticleSlice();
                  }
                }
              } else if (evt.type === "tool_use") {
                const name = evt.tool_name ?? evt.name ?? evt.content?.[0]?.name ?? "tool";
                send({ type: "status", message: `  → ${name}` });
              } else if (evt.type === "status_idle" || evt.type === "status_terminated") {
                if (evt.usage) {
                  const u = evt.usage;
                  send({
                    type: "status",
                    message: `  ✓ session done (${u.duration_seconds?.toFixed?.(1) ?? "?"}s, in=${u.input_tokens ?? 0}+${u.cache_read_input_tokens ?? 0} cached, out=${u.output_tokens ?? 0})`,
                  });
                }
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

type ReplayChunk = { offset_ms: number; payload: { type: string; content?: Array<{ type: string; text?: string }>; tool_name?: string; usage?: { duration_seconds?: number; input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } } };
type Recording = { recorded_at: string; total_ms: number; chunks: ReplayChunk[] };

async function runReplay(send: (p: unknown) => void) {
  const rec = JSON.parse(readFileSync(RECORDING_PATH, "utf-8")) as Recording;
  // Compress timeline: cap to REPLAY_MAX_MS, scale offsets uniformly.
  const scale = Math.min(1, REPLAY_MAX_MS / rec.total_ms);
  send({ type: "status", message: `→ replay (${(rec.total_ms / 1000).toFixed(0)}s comprimido a ${((rec.total_ms * scale) / 1000).toFixed(0)}s)` });

  let textAccum = "";
  let articleStarted = false;
  let articleEnded = false;
  const flush = () => {
    if (articleEnded) return;
    if (!articleStarted) {
      const i = textAccum.indexOf("<article");
      if (i === -1) return;
      textAccum = textAccum.slice(i);
      articleStarted = true;
    }
    const e = textAccum.indexOf("</article>");
    if (e !== -1) {
      send({ type: "html_chunk", content: textAccum.slice(0, e + "</article>".length) });
      textAccum = "";
      articleEnded = true;
      return;
    }
    const safe = Math.max(0, textAccum.length - 16);
    if (safe > 0) {
      send({ type: "html_chunk", content: textAccum.slice(0, safe) });
      textAccum = textAccum.slice(safe);
    }
  };

  const t0 = Date.now();
  for (const chunk of rec.chunks) {
    const target = chunk.offset_ms * scale;
    const wait = target - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const evt = chunk.payload;
    if (evt.type === "agent" && Array.isArray(evt.content)) {
      for (const c of evt.content) {
        if (c.type === "text" && c.text) {
          textAccum += c.text;
          flush();
        }
      }
    } else if (evt.type === "tool_use") {
      const name = evt.tool_name ?? evt.content?.[0]?.type ?? "tool";
      send({ type: "status", message: `  → ${name}` });
    } else if (evt.type === "status_idle" || evt.type === "status_terminated") {
      const u = evt.usage;
      if (u) send({
        type: "status",
        message: `  ✓ replay done (origen ${u.duration_seconds?.toFixed?.(1) ?? "?"}s, in=${u.input_tokens ?? 0}+${u.cache_read_input_tokens ?? 0} cached, out=${u.output_tokens ?? 0})`,
      });
    }
  }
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
    { name: "BCRA", mod: "agents.economia.tools.run_bcra", timeoutMs: 30_000 },
    { name: "INDEC", mod: "agents.economia.tools.run_indec", timeoutMs: 30_000 },
    { name: "SEPA", mod: "agents.economia.tools.run_sepa", timeoutMs: 240_000 },
    { name: "Tesoro", mod: "agents.economia.tools.run_tesoro", timeoutMs: 30_000 },
  ];
  const collected: Record<string, unknown> = {};
  for (const t of tools) {
    send({ type: "status", message: `→ ${t.name}` });
    try {
      const { stdout } = await spawnPython(t.mod, t.timeoutMs);
      collected[t.name.toLowerCase()] = JSON.parse(stdout);
      send({ type: "status", message: `  ✓ ${t.name} ok` });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      send({ type: "status", message: `  ✗ ${t.name}: ${msg.slice(0, 120)}` });
    }
  }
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
