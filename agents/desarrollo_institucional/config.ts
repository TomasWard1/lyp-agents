/**
 * Desarrollo Institucional agent — donor research with trusted-first source
 * priority. Receives a prospect name (person, company, or foundation),
 * pulls signals from a curated set of sources, scores LyP fit, and emits
 * a one-page ficha ready for CRM.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = readFileSync(join(HERE, "prompts/system.md"), "utf-8");

export const desarrolloInstitucionalSkillId =
  process.env.SKILL_DESARROLLO_INSTITUCIONAL_ID || "";

export const desarrolloInstitucionalAgentConfig = {
  name: "LyP / Desarrollo Institucional — Donor research",
  description:
    "Investiga potenciales donantes (persona, empresa o fundación) priorizando fuentes de confianza (Atlas Network, Templeton, prensa argentina, LinkedIn, X). Devuelve ficha ejecutiva con score de match LyP, banderas y approach sugerido.",
  model: "claude-sonnet-4-6" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: desarrolloInstitucionalSkillId
    ? [{
        type: "custom" as const,
        skill_id: desarrolloInstitucionalSkillId,
        version: "latest" as const,
      }]
    : [],
};
