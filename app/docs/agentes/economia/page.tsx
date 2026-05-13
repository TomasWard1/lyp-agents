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
          <CopyableSnippet text="Cloná https://github.com/TomasWard1/lyp-agents y leé AGENTS.md antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente Economía en mi cuenta de Anthropic Managed Agents corriendo `npm run deploy:agents`. Mi ANTHROPIC_API_KEY es: TU_CLAVE_API. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.">
            Cloná <code>https://github.com/TomasWard1/lyp-agents</code> y leé <code>AGENTS.md</code> antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente <strong>Economía</strong> en mi cuenta de Anthropic Managed Agents corriendo <code>npm run deploy:agents</code>. Mi <code>ANTHROPIC_API_KEY</code> es: <code>TU_CLAVE_API</code>. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos. El asistente avisa cuando está listo y te pasa el link a la consola.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Economía.</li>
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
