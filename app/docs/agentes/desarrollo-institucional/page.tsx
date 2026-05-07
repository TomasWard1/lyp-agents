import { DocPage } from "../../DocPage";
import { CopyableSnippet } from "../../CopyableSnippet";

export const metadata = { title: "Desarrollo Institucional — Asistente LyP" };

export default function DesarrolloInstitucional() {
  return (
    <DocPage crumb="Asistente Desarrollo Institucional" title="Asistente Desarrollo Institucional" filename="LyP-asistente-desarrollo-institucional">
      <p className="kicker">Asistente Desarrollo Institucional</p>
      <h1>Desarrollo Institucional</h1>
      <p className="subtitle">
        Investiga donantes potenciales —empresas, individuos, fundaciones— y devuelve un perfil con
        score de fit y recomendación de acercamiento.
      </p>

      <h2>Qué hace</h2>
      <p>
        Recibe un nombre y arma un perfil con: información pública, causas que apoya, donaciones
        previas detectables, alineación con LyP, intereses temáticos, score de fit (1–10) y una
        recomendación concreta sobre cómo acercarse.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> "Investigame a [Empresa X] como donante potencial."</p>
      <p>
        <strong>Devuelve:</strong> perfil de 1 página con sector, tamaño, causas que apoya,
        conexiones con miembros del consejo de LyP si las detecta, score de fit y recomendación
        tipo "vale la pena un primer acercamiento por el área Y, contactar al CFO José Pérez vía
        LinkedIn".
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No accede a información privada (cuentas bancarias, declaraciones fiscales no públicas).</li>
        <li>No carga el perfil a Salesforce — eso requiere desarrollo adicional.</li>
        <li>No genera el mail de outreach — sólo recomienda el ángulo.</li>
        <li>No reemplaza el criterio del equipo de fundraising; el score es un input, no una decisión.</li>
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
          <CopyableSnippet text="Tomá el repositorio https://github.com/TomasWard1/lyp-agents, leé la guía técnica en /docs/tecnica y replicá el asistente Desarrollo Institucional en mi cuenta de Anthropic Managed Agents. Mi clave de API es: TU_CLAVE_API.">
            Tomá el repositorio <code>https://github.com/TomasWard1/lyp-agents</code>, leé la guía técnica en <code>/docs/tecnica</code> y replicá el asistente <strong>Desarrollo Institucional</strong> en mi cuenta de Anthropic Managed Agents. Mi clave de API es: <code>TU_CLAVE_API</code>.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Desarrollo Institucional.</li>
      </ol>
    </DocPage>
  );
}
