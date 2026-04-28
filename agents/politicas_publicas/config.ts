/**
 * Políticas Públicas agent — comparador normativo BORA × corpus LyP.
 * Single skill that wraps the whole pipeline (fetch_bora + match_corpus + run_pp).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = readFileSync(join(HERE, "prompts/system.md"), "utf-8");

export const politicasPublicasSkillId =
  process.env.SKILL_POLITICAS_PUBLICAS_ID || "";

export const politicasPublicasAgentConfig = {
  name: "LyP / Políticas Públicas — Comparador normativo",
  description:
    "Cruza el Boletín Oficial diario contra el corpus de propuestas LyP y devuelve fichas con nivel de alineación, score y diferencias.",
  model: "claude-opus-4-7" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: politicasPublicasSkillId
    ? [{
        type: "custom" as const,
        skill_id: politicasPublicasSkillId,
        version: "latest" as const,
      }]
    : [],
};
