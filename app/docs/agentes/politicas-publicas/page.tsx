import { DocPage } from "../../DocPage";

export const metadata = { title: "Políticas Públicas — Asistente LyP" };

export default function PoliticasPublicas() {
  return (
    <DocPage crumb="Asistente Políticas Públicas" title="Asistente Políticas Públicas" filename="LyP-asistente-politicas-publicas">
      <p className="kicker">Asistente Políticas Públicas</p>
      <h1>Políticas Públicas</h1>
      <p className="subtitle">
        Monitorea el Boletín Oficial todos los días y conecta cada norma nueva con el corpus de
        informes y posiciones previas de LyP.
      </p>

      <h2>Qué hace</h2>
      <p>
        Lee el BORA, identifica las normas relevantes para LyP y para cada una busca informes o
        posiciones previas relacionadas. Devuelve un resumen con la norma, las conexiones y un
        score de relevancia.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> "Monitoreá el BORA de hoy."</p>
      <p>
        <strong>Devuelve:</strong> las 3–5 normas más relevantes del día con título, ámbito, resumen
        en 2 líneas, links a informes de LyP relacionados, y recomendación de acción (publicar
        reacción, archivar, profundizar).
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No interpreta jurídicamente las normas — sólo señala relevancia y conexiones.</li>
        <li>No monitorea boletines provinciales (sólo BORA nacional por ahora).</li>
        <li>No genera la reacción comunicacional — sólo señala que conviene generarla.</li>
        <li>No decide la posición política de LyP — sugiere conexiones con posiciones ya tomadas.</li>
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
            "Leé la documentación técnica y replicá el asistente Políticas Públicas en mi cuenta de
            Anthropic. Mi clave de API está en el archivo de configuración."
          </div>
        </li>
        <li>Pegale la clave de API cuando te la pida (la conseguís en <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>).</li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Políticas Públicas.</li>
      </ol>
    </DocPage>
  );
}
