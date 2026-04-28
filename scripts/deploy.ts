/**
 * Deploy LyP agents to Anthropic Managed Agents.
 *
 * Idempotent: each resource (skill, environment, agent) is upserted by name.
 * Existing resources get a new version; nothing is duplicated. Run on every
 * change; cheap.
 *
 * Steps:
 *   1. Bundle the Python tools + few-shots into a skill ZIP and upload (or
 *      create a new version if the skill already exists).
 *   2. Upsert the shared cloud environment.
 *   3. Upsert the agent referencing the skill.
 *   4. Persist all IDs to .env.local for the Next.js app to consume.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { economiaAgentConfig } from "../agents/economia/config";
import { lypProdEnvironment } from "../environments/lyp-prod";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_SKILLS = "skills-2025-10-02";
const SKILL_DISPLAY_TITLE = "LyP Economía";
const SKILL_NAME = "lyp-economia"; // must match SKILL.md `name` field
const SKILL_SRC = resolve(ROOT, "agents/economia/skill");

function loadDotenv(): void {
  const path = resolve(ROOT, ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function jsonHeaders(beta: string): Record<string, string> {
  return {
    "x-api-key": process.env.ANTHROPIC_API_KEY!,
    "anthropic-version": "2023-06-01",
    "anthropic-beta": beta,
    "content-type": "application/json",
  };
}

async function http<T>(method: string, path: string, beta: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: jsonHeaders(beta),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${res.statusText}\n${await res.text()}`);
  return (await res.json()) as T;
}

async function buildSkillZip(): Promise<string> {
  const stage = `/tmp/${SKILL_NAME}`;
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(`${stage}/tools`, { recursive: true });
  mkdirSync(`${stage}/examples`, { recursive: true });

  const toolsSrc = resolve(ROOT, "agents/economia/tools");
  const tools = [
    "fetch_bcra.py", "fetch_indec.py", "fetch_sepa.py", "scrape_tesoro.py",
    "detect_anomalies.py", "compose_pack.py",
    "run_bcra.py", "run_indec.py", "run_sepa.py", "run_tesoro.py",
  ];
  for (const f of tools) {
    const src = readFileSync(`${toolsSrc}/${f}`, "utf-8");
    const flat = src
      .replace(/from agents\.economia\.tools\./g, "from ")
      .replace(/import agents\.economia\.tools\./g, "import ");
    writeFileSync(`${stage}/tools/${f}`, flat);
  }

  const examplesSrc = resolve(ROOT, "agents/economia/prompts/examples");
  for (const f of [
    "gacetilla-informe-comex-2026-01.md",
    "gacetilla-informe-especial-bcra-2024-04-11.md",
    "gacetilla-informe-semanal-2026-02-09.md",
  ]) {
    writeFileSync(`${stage}/examples/${f}`, readFileSync(`${examplesSrc}/${f}`, "utf-8"));
  }

  const skillMd = existsSync(`${SKILL_SRC}/SKILL.md`)
    ? readFileSync(`${SKILL_SRC}/SKILL.md`, "utf-8")
    : DEFAULT_SKILL_MD;
  writeFileSync(`${stage}/SKILL.md`, skillMd);

  const zipPath = `/tmp/${SKILL_NAME}.zip`;
  rmSync(zipPath, { force: true });
  execFileSync("zip", ["-r", `${SKILL_NAME}.zip`, SKILL_NAME, "-q"], { cwd: "/tmp" });
  return zipPath;
}

async function findSkillIdByTitle(title: string): Promise<string | null> {
  const list = await http<{ data?: Array<{ id: string; display_title: string }> }>(
    "GET",
    "/skills",
    BETA_SKILLS,
  );
  return list.data?.find((s) => s.display_title === title)?.id ?? null;
}

async function upsertSkill(zipPath: string): Promise<{ skill_id: string; version: string }> {
  const existing = await findSkillIdByTitle(SKILL_DISPLAY_TITLE);
  const url = existing ? `${API}/skills/${existing}/versions` : `${API}/skills`;

  const form = new FormData();
  if (!existing) form.append("display_title", SKILL_DISPLAY_TITLE);
  const buf = readFileSync(zipPath);
  form.append("files[]", new Blob([buf as unknown as ArrayBuffer]), `${SKILL_NAME}.zip`);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA_SKILLS,
    },
    body: form,
  });
  if (!res.ok) throw new Error(`skill upsert ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { id: string; latest_version: string };
  return { skill_id: existing ?? json.id, version: json.latest_version };
}

async function findEnvIdByName(name: string): Promise<string | null> {
  const list = await http<{ data?: Array<{ id: string; name: string; archived_at: string | null }> }>(
    "GET",
    "/environments",
    BETA_MANAGED,
  );
  return list.data?.find((e) => e.name === name && !e.archived_at)?.id ?? null;
}

async function upsertEnvironment(): Promise<string> {
  const existing = await findEnvIdByName(lypProdEnvironment.name);
  if (existing) return existing;
  const env = await http<{ id: string }>("POST", "/environments", BETA_MANAGED, lypProdEnvironment);
  return env.id;
}

async function findAgentIdByName(name: string): Promise<string | null> {
  const list = await http<{ data?: Array<{ id: string; name: string; archived_at: string | null }> }>(
    "GET",
    "/agents",
    BETA_MANAGED,
  );
  return list.data?.find((a) => a.name === name && !a.archived_at)?.id ?? null;
}

async function upsertAgent(skillId: string): Promise<{ id: string; version: number }> {
  const config = {
    ...economiaAgentConfig,
    skills: [{ type: "custom" as const, skill_id: skillId, version: "latest" as const }],
  };
  const existing = await findAgentIdByName(economiaAgentConfig.name);
  if (existing) {
    // Updates require the CURRENT version as optimistic-concurrency guard.
    const cur = await http<{ version: number }>("GET", `/agents/${existing}`, BETA_MANAGED);
    return await http<{ id: string; version: number }>(
      "POST",
      `/agents/${existing}`,
      BETA_MANAGED,
      { ...config, version: cur.version },
    );
  }
  return await http<{ id: string; version: number }>("POST", "/agents", BETA_MANAGED, config);
}

const DEFAULT_SKILL_MD = `---
name: lyp-economia
description: Recolecta datos económicos argentinos (BCRA, INDEC, SEPA, Tesoro), detecta anomalías y compone borradores de gacetilla en HTML siguiendo el formato editorial de Fundación Libertad y Progreso.
---

# Asistente de Economía — LyP

Workflow:
1. \`cd tools && python run_bcra.py\`
2. \`python run_indec.py\`
3. \`python run_sepa.py\`
4. \`python run_tesoro.py --limit 1\`
5. Componé la gacetilla en HTML siguiendo los ejemplos en \`examples/\`.
`;

async function main() {
  loadDotenv();
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY missing — set it in .env.local");
  }

  console.log("→ Bundling skill...");
  const zipPath = await buildSkillZip();
  console.log("  zip:", zipPath);

  console.log("→ Upserting skill", SKILL_DISPLAY_TITLE);
  const skill = await upsertSkill(zipPath);
  console.log("  skill_id:", skill.skill_id, "version:", skill.version);

  console.log("→ Upserting environment", lypProdEnvironment.name);
  const envId = await upsertEnvironment();
  console.log("  env_id:", envId);

  console.log("→ Upserting agent", economiaAgentConfig.name);
  const agent = await upsertAgent(skill.skill_id);
  console.log("  agent_id:", agent.id, "version:", agent.version);

  const lines = [
    `ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY}`,
    `LYP_ENVIRONMENT_ID=${envId}`,
    `LYP_ECONOMIA_AGENT_ID=${agent.id}`,
    `SKILL_ECONOMIA_ID=${skill.skill_id}`,
  ].join("\n") + "\n";
  writeFileSync(resolve(ROOT, ".env.local"), lines);
  console.log("\n✓ IDs saved to .env.local");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
