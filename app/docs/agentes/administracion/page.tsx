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
          <CopyableSnippet text="Tomá el repositorio https://github.com/TomasWard1/lyp-agents, leé la guía técnica en /docs/tecnica y replicá el asistente Administración en mi cuenta de Anthropic Managed Agents. Mi clave de API es: TU_CLAVE_API.">
            Tomá el repositorio <code>https://github.com/TomasWard1/lyp-agents</code>, leé la guía técnica en <code>/docs/tecnica</code> y replicá el asistente <strong>Administración</strong> en mi cuenta de Anthropic Managed Agents. Mi clave de API es: <code>TU_CLAVE_API</code>.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Administración subiendo una factura.</li>
      </ol>
    </DocPage>
  );
}
