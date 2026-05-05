import { DocPage } from "../../DocPage";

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
        <li>Abrí el asistente de programación y pegale el link al repositorio del proyecto.</li>
        <li>
          Pedirle:
          <div className="callout">
            "Leé la documentación técnica y replicá el asistente Administración en mi cuenta de
            Anthropic. Mi clave de API está en el archivo de configuración."
          </div>
        </li>
        <li>Pegale la clave de API cuando te la pida (la conseguís en <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>).</li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Administración subiendo una factura.</li>
      </ol>
    </DocPage>
  );
}
