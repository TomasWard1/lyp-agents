/**
 * Deploy LyP agents to Anthropic Managed Agents.
 *
 * Uses raw fetch + beta header because the SDK on npm hasn't wired up the
 * Managed Agents endpoints yet (the product is in beta, released 2026-04-08).
 *
 * Usage: tsx scripts/deploy.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { economiaAgentConfig } from "../agents/economia/config";
import { lypProdEnvironment } from "../environments/lyp-prod";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API_BASE = "https://api.anthropic.com/v1";
const BETA_HEADER = "managed-agents-2026-04-01";

function loadDotenv(): void {
  const path = resolve(ROOT, ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA_HEADER,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${path} → ${res.status} ${res.statusText}\n${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function main() {
  loadDotenv();
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY missing — set it in .env.local");
  }

  console.log("→ Creating environment", lypProdEnvironment.name);
  const env = await api<{ id: string }>("/environments", lypProdEnvironment);
  console.log("  env_id:", env.id);

  console.log("→ Creating agent", economiaAgentConfig.name);
  const agent = await api<{ id: string; version: number }>("/agents", economiaAgentConfig);
  console.log("  agent_id:", agent.id, "version:", agent.version);

  const lines = [
    `ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY}`,
    `LYP_ENVIRONMENT_ID=${env.id}`,
    `LYP_ECONOMIA_AGENT_ID=${agent.id}`,
  ].join("\n") + "\n";
  writeFileSync(resolve(ROOT, ".env.local"), lines);
  console.log("\n✓ IDs saved to .env.local");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
