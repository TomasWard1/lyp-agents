import { DocPage } from "../../DocPage";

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
        <li>Abrí el asistente de programación y pegale el link al repositorio del proyecto.</li>
        <li>
          Pedirle:
          <div className="callout">
            "Leé la documentación técnica y replicá el asistente Comunicación en mi cuenta de
            Anthropic. Mi clave de API está en el archivo de configuración."
          </div>
        </li>
        <li>Pegale la clave de API cuando te la pida (la conseguís en <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>).</li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Comunicación pidiendo un clipping del día.</li>
      </ol>
    </DocPage>
  );
}
