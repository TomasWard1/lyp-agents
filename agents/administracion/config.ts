/**
 * Administración agent — comprobante hell.
 * Reads a Factura A PDF, extracts fields with native vision, classifies the
 * gasto, and matches the proveedor against the Contabilium catalog.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = readFileSync(join(HERE, "prompts/system.md"), "utf-8");

export const administracionSkillId = process.env.SKILL_ADMINISTRACION_ID || "";

export const administracionAgentConfig = {
  name: "LyP / Administración — Comprobante hell",
  description:
    "Lee facturas argentinas en PDF, extrae los campos del comprobante (CAE, CUIT, items, totales), clasifica categoría de gasto y centro de costo, y matchea proveedor contra el catálogo de Contabilium.",
  model: "claude-haiku-4-5" as const,
  system: SYSTEM_PROMPT,
  tools: [{ type: "agent_toolset_20260401" as const }],
  skills: administracionSkillId
    ? [{
        type: "custom" as const,
        skill_id: administracionSkillId,
        version: "latest" as const,
      }]
    : [],
};
