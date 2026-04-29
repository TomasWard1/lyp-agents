/**
 * Comunicación agent — daily mentions monitor across Argentine web media.
 * Searches a curated list of outlets, extracts mentions of LyP and its
 * voceros, dedupes, classifies tone, returns structured dashboard data.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = readFileSync(join(HERE, "prompts/system.md"), "utf-8");

export const comunicacionSkillId = process.env.SKILL_COMUNICACION_ID || "";

export const comunicacionAgentConfig = {
  name: "LyP / Comunicación — Red de menciones",
  description:
    "Recopila menciones diarias de Fundación Libertad y Progreso y sus voceros en medios argentinos web. Deduplica, clasifica por tono y tema, estima alcance. Devuelve un dashboard con feed + agregaciones.",
  model: "claude-sonnet-4-6" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: comunicacionSkillId
    ? [{
        type: "custom" as const,
        skill_id: comunicacionSkillId,
        version: "latest" as const,
      }]
    : [],
};
