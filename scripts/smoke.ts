/**
 * Smoke test: open a session, post a user message, read events for ~30s.
 * Used to verify a freshly deployed agent actually runs end-to-end on
 * Managed Agents (not just registers). Ignores output content; we just
 * want to see the agent pick up the skill and emit at least one tool_use
 * or message event.
 *
 * Usage:
 *   npx tsx scripts/smoke.ts <agent_env_var> "<prompt>"
 *
 * Example:
 *   npx tsx scripts/smoke.ts LYP_ADMINISTRACION_AGENT_ID "Procesá la factura demo en tools/factura-demo.pdf"
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_STREAM = "agent-api-2026-03-01";

function loadDotenv() {
  const path = resolve(ROOT, ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main() {
  loadDotenv();
  const [, , agentEnvVar, prompt] = process.argv;
  if (!agentEnvVar || !prompt) {
    console.error("usage: smoke.ts <AGENT_ENV_VAR> \"<prompt>\"");
    process.exit(1);
  }
  const apiKey = process.env.ANTHROPIC_API_KEY!;
  const agentId = process.env[agentEnvVar];
  const envId = process.env.LYP_ENVIRONMENT_ID;
  if (!agentId || !envId) throw new Error(`missing ${agentEnvVar} or LYP_ENVIRONMENT_ID`);

  console.log(`→ ${agentEnvVar} = ${agentId}`);
  const sess = await fetch(`${API}/sessions`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA_MANAGED,
      "content-type": "application/json",
    },
    body: JSON.stringify({ agent: agentId, environment_id: envId }),
  });
  if (!sess.ok) throw new Error(`session: ${sess.status} ${await sess.text()}`);
  const { id: sessionId } = (await sess.json()) as { id: string };
  console.log(`  session: ${sessionId}`);

  const stream = await fetch(`${API}/sessions/${sessionId}/stream?beta=true`, {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA_STREAM,
      accept: "text/event-stream",
    },
  });
  if (!stream.ok || !stream.body) throw new Error(`stream: ${stream.status} ${await stream.text()}`);
  console.log("  stream open");

  const send = await fetch(`${API}/sessions/${sessionId}/events`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA_MANAGED,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      events: [{ type: "user.message", content: [{ type: "text", text: prompt }] }],
    }),
  });
  if (!send.ok) throw new Error(`send: ${send.status} ${await send.text()}`);
  console.log(`  prompt sent: "${prompt.slice(0, 60)}…"`);

  const reader = stream.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  const start = Date.now();
  const counts: Record<string, number> = {};
  let firstMsgPrinted = false;

  while (Date.now() - start < 90_000) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const json = line.slice(5).trim();
      if (!json || json === "[DONE]") continue;
      try {
        const evt = JSON.parse(json);
        const t = evt.type ?? evt.event ?? "?";
        counts[t] = (counts[t] || 0) + 1;
        if (t === "tool_use" || t.includes("tool")) {
          console.log(`  ${t}: ${evt.name ?? evt.tool ?? ""} ${(evt.input?.command ?? "").slice(0, 80)}`);
        }
        if ((t === "message" || t === "agent.message") && !firstMsgPrinted) {
          firstMsgPrinted = true;
          const txt = (evt.content ?? evt.delta?.text ?? "").toString().slice(0, 200);
          console.log(`  agent says: ${txt}`);
        }
        if (t === "session.idle" || t === "status_idle" || t === "idle") {
          console.log("  session idle — agent finished");
          console.log("  event counts:", JSON.stringify(counts));
          process.exit(0);
        }
      } catch { /* ignore */ }
    }
  }
  console.log("  timeout — event counts:", JSON.stringify(counts));
}

main().catch((e) => { console.error(e); process.exit(1); });
