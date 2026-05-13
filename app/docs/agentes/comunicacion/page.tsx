import { DocPage } from "../../DocPage";
import { CopyableSnippet } from "../../CopyableSnippet";

export const metadata = { title: "Comunicación — Asistente LyP" };

export default function Comunicacion() {
  return (
    <DocPage crumb="Asistente Comunicación" title="Asistente Comunicación" filename="LyP-asistente-comunicacion">
      <p className="kicker">Asistente Comunicación</p>
      <h1>Comunicación</h1>
      <p className="subtitle">
        Escanea medios argentinos diariamente, detecta menciones a LyP y a sus voceros, las
        clasifica por relevancia y tono, y elimina duplicados.
      </p>

      <h2>Qué hace</h2>
      <p>
        Hace un barrido por los principales medios argentinos buscando menciones a "Libertad y
        Progreso", a sus voceros y a los temas que LyP cubre. Para cada mención: extrae título,
        medio, autor, fecha, contexto, y la clasifica por relevancia y tono. Agrupa notas
        replicadas en varios medios.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> "Hacé un clipping de hoy."</p>
      <p>
        <strong>Devuelve:</strong> tabla con cada mención: medio, título con link, autor, relevancia
        (alta/media/baja), tono (favorable/neutral/crítico), y un párrafo de contexto. Las notas
        replicadas aparecen agrupadas en una sola fila.
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No accede a contenido detrás de paywalls. Si la nota requiere suscripción, registra el título y el medio pero no el contenido.</li>
        <li>No monitorea redes sociales — sólo medios web tradicionales.</li>
        <li>No genera el reporte final para la dirección — devuelve la data.</li>
        <li>No mide impacto (alcance, impresiones).</li>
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
          <CopyableSnippet text="Cloná https://github.com/TomasWard1/lyp-agents y leé AGENTS.md antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente Comunicación en mi cuenta de Anthropic Managed Agents corriendo `npm run deploy:agents`. Mi ANTHROPIC_API_KEY es: TU_CLAVE_API. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.">
            Cloná <code>https://github.com/TomasWard1/lyp-agents</code> y leé <code>AGENTS.md</code> antes de hacer nada — tiene las reglas para que no alucines (no necesitás GitHub, no me pidas rotar la API key, deployá vos con bash). Replicá el asistente <strong>Comunicación</strong> en mi cuenta de Anthropic Managed Agents corriendo <code>npm run deploy:agents</code>. Mi <code>ANTHROPIC_API_KEY</code> es: <code>TU_CLAVE_API</code>. Cuando termines, pasame el link directo al agente en console.anthropic.com → Agents.
          </CopyableSnippet>
        </li>
        <li>Esperá 1–2 minutos. El asistente avisa cuando está listo y te pasa el link a la consola.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Comunicación pidiendo un clipping del día.</li>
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
