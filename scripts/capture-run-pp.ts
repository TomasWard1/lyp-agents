/**
 * Capture a Políticas Públicas agent run for replay during the workshop.
 * Saves to agents/politicas_publicas/recording.json — same format as Economía.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_STREAM = "agent-api-2026-03-01";
const RECORDING_PATH = resolve(ROOT, "agents/politicas_publicas/recording.json");

function loadDotenv(): void {
  const path = resolve(ROOT, ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main() {
  loadDotenv();
  const apiKey = process.env.ANTHROPIC_API_KEY!;
  const agentId = process.env.LYP_POLITICAS_PUBLICAS_AGENT_ID!;
  const envId = process.env.LYP_ENVIRONMENT_ID!;
  if (!apiKey || !agentId || !envId) throw new Error("Missing env vars");

  const chunks: { offset_ms: number; payload: unknown }[] = [];
  const t0 = Date.now();
  const log = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s] ${m}`);

  log("→ creating session");
  const sessionRes = await fetch(`${API}/sessions`, {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_MANAGED, "content-type": "application/json" },
    body: JSON.stringify({ agent: agentId, environment_id: envId }),
  });
  if (!sessionRes.ok) throw new Error(await sessionRes.text());
  const session = (await sessionRes.json()) as { id: string };
  log(`  ${session.id}`);

  log("→ opening stream");
  const streamRes = await fetch(`${API}/sessions/${session.id}/stream?beta=true`, {
    method: "GET",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_STREAM, accept: "text/event-stream" },
  });
  if (!streamRes.ok || !streamRes.body) throw new Error(`stream: ${await streamRes.text()}`);

  log("→ sending prompt");
  await fetch(`${API}/sessions/${session.id}/events`, {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-beta": BETA_MANAGED, "content-type": "application/json" },
    body: JSON.stringify({
      events: [{ type: "user.message", content: [{ type: "text", text: "Comparame los decretos de hoy con el corpus LyP." }] }],
    }),
  });

  log("→ recording");
  const reader = streamRes.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let done = false;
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
        chunks.push({ offset_ms: Date.now() - t0, payload: evt });
        if (evt.type === "status_idle" || evt.type === "status_terminated") {
          done = true;
          log(`  done — ${chunks.length} events`);
        }
      } catch { /* ignore */ }
    }
  }

  const total = Date.now() - t0;
  writeFileSync(
    RECORDING_PATH,
    JSON.stringify({ recorded_at: new Date().toISOString(), session_id: session.id, total_ms: total, chunks }, null, 2),
  );
  log(`✓ saved → ${RECORDING_PATH}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
