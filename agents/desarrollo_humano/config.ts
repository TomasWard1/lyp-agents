/**
 * Desarrollo Humano agent — "Sherlock". Takes a research topic + a list of
 * sources, fetches them, synthesizes neutral first, then connects to the
 * LyP corpus, then drafts a policy memo.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = readFileSync(join(HERE, "prompts/system.md"), "utf-8");

export const desarrolloHumanoSkillId = process.env.SKILL_DESARROLLO_HUMANO_ID || "";

export const desarrolloHumanoAgentConfig = {
  name: "LyP / Desarrollo Humano — Sherlock",
  description:
    "Recibe un tema y una lista de fuentes, las baja, sintetiza neutral primero (datos, voces, consenso/disenso), después cruza con el corpus de propuestas históricas LyP, y devuelve un borrador de policy memo.",
  model: "claude-sonnet-4-6" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: desarrolloHumanoSkillId
    ? [{
        type: "custom" as const,
        skill_id: desarrolloHumanoSkillId,
        version: "latest" as const,
      }]
    : [],
};
