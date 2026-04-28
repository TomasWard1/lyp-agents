/**
 * Economía agent configuration for Anthropic Managed Agents.
 *
 * The system prompt is loaded from prompts/system.md at deploy time, with the
 * three example gacetillas inlined. The Python tools live in agents/economia/tools/
 * and are invoked by the agent via the built-in `bash` tool.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

function loadPromptWithIncludes(promptPath: string): string {
  const raw = readFileSync(promptPath, "utf-8");
  const baseDir = dirname(promptPath);
  return raw.replace(/^@import\s+(.+)$/gm, (_, rel: string) => {
    const file = join(baseDir, rel.trim());
    return readFileSync(file, "utf-8");
  });
}

const SYSTEM_PROMPT = loadPromptWithIncludes(join(HERE, "prompts/system.md"));

// Skill ID returned by POST /v1/skills after uploading agents/economia/skill/.
// The skill bundles the Python tools (fetch_bcra, run_*, scrape_tesoro, etc.)
// and the few-shot example gacetillas; only its 1-line description sits in the
// system prompt by default — Level-2 instructions and Level-3 resources load
// on demand. Update via SKILL_ECONOMIA_ID in .env.local or pass as override.
export const economiaSkillId = process.env.SKILL_ECONOMIA_ID || "skill_01G1eopF5Evh4ADgRkpjWL8K";

export const economiaAgentConfig = {
  name: "LyP / Economía — Asistente del economista",
  description:
    "Recolecta datos económicos de fuentes oficiales (BCRA, INDEC, SEPA, Tesoro) y compone un borrador de gacetilla en HTML siguiendo el formato editorial LyP.",
  model: "claude-opus-4-7" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: [
    {
      type: "custom" as const,
      skill_id: economiaSkillId,
      version: "latest" as const,
    },
  ],
};
