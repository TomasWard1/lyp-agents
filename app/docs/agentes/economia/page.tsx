import { DocPage } from "../../DocPage";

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
        <li>Abrí el asistente de programación y pegale el link al repositorio del proyecto.</li>
        <li>
          Pedirle:
          <div className="callout">
            "Leé la documentación técnica del proyecto y replicá el asistente Economía en mi cuenta
            de Anthropic. Mi clave de API está en el archivo de configuración."
          </div>
        </li>
        <li>Pegale la clave de API cuando te la pida (la conseguís en <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>).</li>
        <li>Esperá 1–2 minutos. El asistente avisa cuando está listo.</li>
        <li>Probalo desde el <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a> → Agents → Economía.</li>
      </ol>
      <div className="callout info">
        El asistente de programación no necesita acceso a sistemas internos de la Fundación. Toda la
        información para configurarlo está en el repositorio.
      </div>
    </DocPage>
  );
}
