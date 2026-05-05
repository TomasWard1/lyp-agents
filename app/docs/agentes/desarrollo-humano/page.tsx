import { DocPage } from "../../DocPage";

export const metadata = { title: "Desarrollo Humano — Asistente LyP" };

export default function DesarrolloHumano() {
  return (
    <DocPage crumb="Asistente Desarrollo Humano" title="Asistente Desarrollo Humano" filename="LyP-asistente-desarrollo-humano">
      <p className="kicker">Asistente Desarrollo Humano</p>
      <h1>Desarrollo Humano</h1>
      <p className="subtitle">
        Lee informes y documentos sobre política social, extrae el dato relevante y lo cruza con
        las fichas existentes de LyP. Acelera el research detrás de un memo o artículo.
      </p>

      <h2>Qué hace</h2>
      <p>
        Recibe links o documentos sobre un tema (pobreza, educación, salud, empleo) y devuelve un
        resumen estructurado con el dato clave, la fuente, y links a fichas o informes previos de
        LyP que tratan el mismo tema.
      </p>

      <h2>Ejemplo</h2>
      <p><strong>Pedido:</strong> "Mirá este informe de UNICEF sobre pobreza infantil: [URL]. ¿Hay algo de LyP que se conecte?"</p>
      <p>
        <strong>Devuelve:</strong> resumen del informe en 1 párrafo, indicador clave que reporta,
        comparación con el último dato disponible, y 2–3 links a fichas de LyP sobre el mismo tema
        con cita de la posición tomada.
      </p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No es un buscador — necesita que le des la URL o el documento.</li>
        <li>No accede a documentos privados de la Fundación que no estén cargados previamente.</li>
        <li>No escribe el memo final — devuelve insumos para que el equipo lo redacte.</li>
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
            "Leé la documentación técnica y replicá el asistente Desarrollo Humano en mi cuenta de
            Anthropic. Mi clave de API está en el archivo de configuración."
          </div>
        </li>
        <li>Pegale la clave de API cuando te la pida (la conseguís en <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>).</li>
        <li>Esperá 1–2 minutos.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Desarrollo Humano.</li>
      </ol>
    </DocPage>
  );
}
