import { DocPage } from "../../DocPage";
import { CopyableSnippet } from "../../CopyableSnippet";

export const metadata = { title: "Economía — Asistente LyP" };

export default function Economia() {
  return (
    <DocPage crumb="Asistente Economía" title="Asistente Economía" filename="LyP-asistente-economia">
      <p className="kicker">Asistente Economía</p>
      <h1>Economía</h1>
      <p className="subtitle">
        Arma una gacetilla diaria con datos macro oficiales, lista para que el equipo revise y publique.
      </p>

      <h2>Qué hace</h2>
      <p>
        Cada vez que se lo invoca, busca los últimos datos en BCRA, INDEC, SEPA y licitaciones del
        Tesoro, detecta variaciones fuera de lo habitual y compone un primer borrador en formato
        editorial con KPIs, lead, análisis y notas al pie.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> "Armá la gacetilla del cierre de hoy."</p>
      <p>
        <strong>Devuelve:</strong> una gacetilla con tipo de cambio, IPC último publicado, variaciones
        SEPA destacadas, resultado de la última licitación del Tesoro, y observaciones sobre números
        que se aparten del promedio histórico.
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No publica la gacetilla — siempre pasa por revisión humana.</li>
        <li>No interpreta política económica; presenta los datos con contexto histórico simple.</li>
        <li>No tiene memoria entre corridas: cada gacetilla se compone desde cero.</li>
      </ul>

      <h2>Cómo crear este asistente</h2>
      <p>
        Para tener este asistente funcionando en una cuenta de la Fundación no hace falta saber programar. Le pedís a un asistente de programación con IA (Claude Cowork, Claude Code,
        Cursor) que lo configure a partir del repositorio del proyecto.
      </p>
      <ol>
        <li>
          Abrí el asistente de programación (Claude Cowork, Claude Code o Cursor) y pegale este mensaje. Reemplazá <code>TU_CLAVE_API</code> por la clave que conseguís en{" "}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>:
          <CopyableSnippet text="Tomá el repositorio https://github.com/TomasWard1/lyp-agents, leé la guía técnica en /docs/tecnica y replicá el asistente Economía en mi cuenta de Anthropic Managed Agents. Mi clave de API es: TU_CLAVE_API.">
            Tomá el repositorio <code>https://github.com/TomasWard1/lyp-agents</code>, leé la guía técnica en <code>/docs/tecnica</code> y replicá el asistente <strong>Economía</strong> en mi cuenta de Anthropic Managed Agents. Mi clave de API es: <code>TU_CLAVE_API</code>.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos. El asistente avisa cuando está listo.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Economía.</li>
      </ol>
    </DocPage>
  );
}
