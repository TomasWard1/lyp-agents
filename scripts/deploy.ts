/**
 * Deploy LyP agents to Anthropic Managed Agents (idempotent).
 *
 * Loops over each registered agent spec:
 *  1. Bundles the agent's tools + corpus/examples into a skill ZIP and upserts.
 *  2. Upserts the shared cloud environment.
 *  3. Upserts the agent referencing its skill.
 *  4. Persists IDs to .env.local.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { economiaAgentConfig } from "../agents/economia/config";
import { politicasPublicasAgentConfig } from "../agents/politicas_publicas/config";
import { desarrolloHumanoAgentConfig } from "../agents/desarrollo_humano/config";
import { administracionAgentConfig } from "../agents/administracion/config";
import { desarrolloInstitucionalAgentConfig } from "../agents/desarrollo_institucional/config";
import { comunicacionAgentConfig } from "../agents/comunicacion/config";
import { lypProdEnvironment } from "../environments/lyp-prod";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.anthropic.com/v1";
const BETA_MANAGED = "managed-agents-2026-04-01";
const BETA_SKILLS = "skills-2025-10-02";

type AgentSpec = {
  agentEnvKey: string;     // env var that holds the agent_id
  skillEnvKey: string;     // env var that holds the skill_id
  skillName: string;       // matches SKILL.md `name` field
  skillTitle: string;      // human-readable display
  agentConfig: { name: string; [k: string]: unknown };
  agentDir: string;        // absolute path to agents/<area>/
  toolFiles: string[];     // python files to bundle, flat
  extraDirs?: { src: string; dest: string }[]; // examples/, corpus/, etc.
};

const SPECS: AgentSpec[] = [
  {
    agentEnvKey: "LYP_ECONOMIA_AGENT_ID",
    skillEnvKey: "SKILL_ECONOMIA_ID",
    skillName: "lyp-economia",
    skillTitle: "LyP Economía",
    agentConfig: economiaAgentConfig,
    agentDir: resolve(ROOT, "agents/economia"),
    toolFiles: [
      "fetch_bcra.py", "fetch_indec.py", "fetch_sepa.py", "scrape_tesoro.py",
      "detect_anomalies.py", "compose_pack.py",
      "run_bcra.py", "run_indec.py", "run_sepa.py", "run_tesoro.py",
    ],
    extraDirs: [
      { src: "prompts/examples", dest: "examples" },
    ],
  },
  {
    agentEnvKey: "LYP_POLITICAS_PUBLICAS_AGENT_ID",
    skillEnvKey: "SKILL_POLITICAS_PUBLICAS_ID",
    skillName: "lyp-politicas-publicas",
    skillTitle: "LyP Políticas Públicas",
    agentConfig: politicasPublicasAgentConfig,
    agentDir: resolve(ROOT, "agents/politicas_publicas"),
    toolFiles: ["fetch_bora.py", "match_corpus.py", "run_pp.py"],
    extraDirs: [
      { src: "corpus/processed", dest: "corpus/processed" },
      { src: "corpus/index.json", dest: "corpus/index.json" },
    ],
  },
  {
    agentEnvKey: "LYP_DESARROLLO_HUMANO_AGENT_ID",
    skillEnvKey: "SKILL_DESARROLLO_HUMANO_ID",
    skillName: "lyp-desarrollo-humano",
    skillTitle: "LyP Desarrollo Humano",
    agentConfig: desarrolloHumanoAgentConfig,
    agentDir: resolve(ROOT, "agents/desarrollo_humano"),
    toolFiles: ["fetch_url.py", "find_lyp_fichas.py"],
    extraDirs: [
      { src: "corpus/processed", dest: "corpus/processed" },
      { src: "corpus/index.json", dest: "corpus/index.json" },
    ],
  },
  {
    agentEnvKey: "LYP_ADMINISTRACION_AGENT_ID",
    skillEnvKey: "SKILL_ADMINISTRACION_ID",
    skillName: "lyp-administracion",
    skillTitle: "LyP Administración",
    agentConfig: administracionAgentConfig,
    agentDir: resolve(ROOT, "agents/administracion"),
    toolFiles: ["match_proveedor.py"],
    extraDirs: [
      { src: "tools/proveedores_catalogo.json", dest: "tools/proveedores_catalogo.json" },
      { src: "tools/factura-demo.pdf", dest: "tools/factura-demo.pdf" },
    ],
  },
  {
    agentEnvKey: "LYP_DESARROLLO_INSTITUCIONAL_AGENT_ID",
    skillEnvKey: "SKILL_DESARROLLO_INSTITUCIONAL_ID",
    skillName: "lyp-desarrollo-institucional",
    skillTitle: "LyP Desarrollo Institucional",
    agentConfig: desarrolloInstitucionalAgentConfig,
    agentDir: resolve(ROOT, "agents/desarrollo_institucional"),
    toolFiles: ["fetch_url.py", "score_donor.py"],
    extraDirs: [
      { src: "tools/trusted_sources.json", dest: "tools/trusted_sources.json" },
    ],
  },
  {
    agentEnvKey: "LYP_COMUNICACION_AGENT_ID",
    skillEnvKey: "SKILL_COMUNICACION_ID",
    skillName: "lyp-comunicacion",
    skillTitle: "LyP Comunicación",
    agentConfig: comunicacionAgentConfig,
    agentDir: resolve(ROOT, "agents/comunicacion"),
    toolFiles: ["fetch_url.py", "dedupe_classify.py"],
    extraDirs: [
      { src: "tools/medios_argentinos.json", dest: "tools/medios_argentinos.json" },
    ],
  },
];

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

function copyRecursive(src: string, dest: string) {
  const stat = statSync(src);
  if (stat.isFile()) {
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, readFileSync(src));
    return;
  }
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    copyRecursive(join(src, entry), join(dest, entry));
  }
}

function buildSkillZip(spec: AgentSpec): string {
  const stage = `/tmp/${spec.skillName}`;
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(`${stage}/tools`, { recursive: true });

  const toolsSrc = join(spec.agentDir, "tools");
  for (const f of spec.toolFiles) {
    const src = readFileSync(join(toolsSrc, f), "utf-8");
    const flat = src
      .replace(/from agents\.economia\.tools\./g, "from ")
      .replace(/import agents\.economia\.tools\./g, "import ")
      .replace(/from agents\.politicas_publicas\.tools\./g, "from ")
      .replace(/import agents\.politicas_publicas\.tools\./g, "import ");
    writeFileSync(join(stage, "tools", f), flat);
  }

  for (const dir of spec.extraDirs || []) {
    const srcAbs = join(spec.agentDir, dir.src);
    const destAbs = join(stage, dir.dest);
    if (existsSync(srcAbs)) copyRecursive(srcAbs, destAbs);
  }

  const skillMd = join(spec.agentDir, "skill", "SKILL.md");
  if (!existsSync(skillMd)) throw new Error(`Missing SKILL.md at ${skillMd}`);
  writeFileSync(join(stage, "SKILL.md"), readFileSync(skillMd));

  const zipPath = `/tmp/${spec.skillName}.zip`;
  rmSync(zipPath, { force: true });
  execFileSync("zip", ["-r", `${spec.skillName}.zip`, spec.skillName, "-q"], { cwd: "/tmp" });
  return zipPath;
}

async function findSkillIdByTitle(title: string): Promise<string | null> {
  const list = await http<{ data?: Array<{ id: string; display_title: string }> }>(
    "GET", "/skills", BETA_SKILLS,
  );
  return list.data?.find((s) => s.display_title === title)?.id ?? null;
}

async function upsertSkill(spec: AgentSpec, zipPath: string): Promise<{ skill_id: string }> {
  const existing = await findSkillIdByTitle(spec.skillTitle);
  const url = existing ? `${API}/skills/${existing}/versions` : `${API}/skills`;
  const form = new FormData();
  if (!existing) form.append("display_title", spec.skillTitle);
  const buf = readFileSync(zipPath);
  form.append("files[]", new Blob([buf as unknown as ArrayBuffer]), `${spec.skillName}.zip`);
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
  const json = (await res.json()) as { id: string };
  return { skill_id: existing ?? json.id };
}

async function findEnvIdByName(name: string): Promise<string | null> {
  const list = await http<{ data?: Array<{ id: string; name: string; archived_at: string | null }> }>(
    "GET", "/environments", BETA_MANAGED,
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
    "GET", "/agents", BETA_MANAGED,
  );
  return list.data?.find((a) => a.name === name && !a.archived_at)?.id ?? null;
}

async function upsertAgent(spec: AgentSpec, skillId: string): Promise<{ id: string; version: number }> {
  const config = {
    ...spec.agentConfig,
    skills: [{ type: "custom" as const, skill_id: skillId, version: "latest" as const }],
  };
  const existing = await findAgentIdByName(spec.agentConfig.name);
  if (existing) {
    const cur = await http<{ version: number }>("GET", `/agents/${existing}`, BETA_MANAGED);
    return await http<{ id: string; version: number }>(
      "POST", `/agents/${existing}`, BETA_MANAGED, { ...config, version: cur.version },
    );
  }
  return await http<{ id: string; version: number }>("POST", "/agents", BETA_MANAGED, config);
}

function persistEnv(updates: Record<string, string>) {
  const path = resolve(ROOT, ".env.local");
  const existing = existsSync(path)
    ? Object.fromEntries(
        readFileSync(path, "utf-8").split("\n").map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m![1], m![2]]),
      )
    : {};
  const merged = { ...existing, ...updates };
  const content = Object.entries(merged).map(([k, v]) => `${k}=${v}`).join("\n") + "\n";
  writeFileSync(path, content);
}

async function main() {
  loadDotenv();
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY missing");

  console.log("→ Upserting environment", lypProdEnvironment.name);
  const envId = await upsertEnvironment();
  console.log("  env_id:", envId);

  const updates: Record<string, string> = {
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    LYP_ENVIRONMENT_ID: envId,
  };

  for (const spec of SPECS) {
    console.log(`\n→ ${spec.skillTitle}`);
    const zipPath = buildSkillZip(spec);
    console.log("  bundle:", zipPath);
    const skill = await upsertSkill(spec, zipPath);
    console.log("  skill_id:", skill.skill_id);
    process.env[spec.skillEnvKey] = skill.skill_id;
    const agent = await upsertAgent(spec, skill.skill_id);
    console.log("  agent_id:", agent.id, "v" + agent.version);
    updates[spec.skillEnvKey] = skill.skill_id;
    updates[spec.agentEnvKey] = agent.id;
  }

  persistEnv(updates);
  console.log("\n✓ IDs saved to .env.local");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
