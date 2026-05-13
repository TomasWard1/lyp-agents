import { DocPage } from "../../DocPage";
import { CopyableSnippet } from "../../CopyableSnippet";

export const metadata = { title: "Administración — Asistente LyP" };

export default function Administracion() {
  return (
    <DocPage crumb="Asistente Administración" title="Asistente Administración" filename="LyP-asistente-administracion">
      <p className="kicker">Asistente Administración</p>
      <h1>Administración</h1>
      <p className="subtitle">
        Lee facturas en PDF o imagen, identifica al proveedor, extrae los datos clave y prepara el
        asiento contable.
      </p>

      <h2>Qué hace</h2>
      <p>
        Recibe una factura como PDF o imagen, detecta proveedor, total, IVA, fecha y número de
        comprobante, y la matchea contra el catálogo interno de proveedores para sugerir la
        categoría contable. Devuelve los datos listos para asentar.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> una factura adjunta como PDF o foto.</p>
      <p>
        <strong>Devuelve:</strong> proveedor identificado, total, IVA discriminado, fecha, número,
        categoría sugerida, y un nivel de confianza. Si el proveedor no está en el catálogo, lo
        marca para revisión.
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No carga la factura a Contabilium — eso requiere desarrollo adicional.</li>
        <li>No procesa facturas no legibles (foto borrosa, texto cortado).</li>
        <li>No detecta facturas duplicadas — eso queda en el equipo administrativo.</li>
        <li>No valida contra AFIP la validez del comprobante.</li>
      </ul>

      <h2>Cómo crear este asistente</h2>
      <p>
        Le pedís a un asistente de programación con IA (<a href="https://www.claude.com" target="_blank" rel="noopener noreferrer">Claude</a>, <a href="https://docs.claude.com/en/docs/claude-code/overview" target="_blank" rel="noopener noreferrer">Claude Code</a>, <a href="https://cursor.com" target="_blank" rel="noopener noreferrer">Cursor</a>) que lo
        configure a partir del repositorio. No hace falta saber programar.
      </p>
      <ol>
        <li>
          Abrí el asistente de programación (Claude Cowork, Claude Code o Cursor) y pegale este mensaje. Reemplazá <code>TU_CLAVE_API</code> por la clave que conseguís en{" "}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>:
          <CopyableSnippet text="Cloná https://github.com/TomasWard1/lyp-agents y leé AGENTS.md antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente Administración en mi cuenta de Anthropic Managed Agents corriendo `npm run deploy:agents`. Mi ANTHROPIC_API_KEY es: TU_CLAVE_API. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.">
            Cloná <code>https://github.com/TomasWard1/lyp-agents</code> y leé <code>AGENTS.md</code> antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente <strong>Administración</strong> en mi cuenta de Anthropic Managed Agents corriendo <code>npm run deploy:agents</code>. Mi <code>ANTHROPIC_API_KEY</code> es: <code>TU_CLAVE_API</code>. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos. El asistente avisa cuando está listo y te pasa el link a la consola.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Administración subiendo una factura.</li>
        <li>
          <strong>Si se va por las ramas</strong> (te pide token de GitHub, te dice que rotes la clave, o te entrega archivos para que los copies a mano), respondele:
          <CopyableSnippet text="Releé AGENTS.md. Tenés bash y podés deployar vos directo con `npm run deploy:agents`. No necesito GitHub. No rotes mi clave. El resultado esperado es el agente vivo en console.anthropic.com → Agents, no archivos para que yo copie.">
            Releé <code>AGENTS.md</code>. Tenés bash y podés deployar vos directo con <code>npm run deploy:agents</code>. No necesito GitHub. No rotes mi clave. El resultado esperado es el agente vivo en console.anthropic.com → Agents, no archivos para que yo copie.
          </CopyableSnippet>
        </li>
      </ol>
    </DocPage>
  );
}
