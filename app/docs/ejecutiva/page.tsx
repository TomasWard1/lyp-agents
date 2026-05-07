import { DocPage } from "../DocPage";

export const metadata = { title: "Guía ejecutiva — Asistentes LyP" };

export default function Ejecutiva() {
  return (
    <DocPage crumb="Guía ejecutiva" title="Guía ejecutiva" filename="LyP-asistentes-guia-ejecutiva">
      <p className="kicker">Para dirección</p>
      <h1>Guía ejecutiva</h1>
      <p className="subtitle">
        Qué se necesita para implementar los seis asistentes en la Fundación, qué hace cada uno y
        cuánto costaría operarlos por mes.
      </p>

      <h2>Qué se necesita</h2>
      <p>
        Una sola cosa: una cuenta de{" "}
        <a href="https://www.anthropic.com" target="_blank" rel="noopener noreferrer">Anthropic</a>{" "}
        con acceso a{" "}
        <a href="https://docs.anthropic.com/en/docs/claude-code/sub-agents" target="_blank" rel="noopener noreferrer">Managed Agents</a>.
        No hay licencias mensuales fijas, no hay servidores propios que mantener, no hay otros
        proveedores. Se paga por uso, igual que la luz: si nadie los usa, no se paga nada.
      </p>

      <h2>Qué hace cada asistente</h2>
      <table>
        <thead>
          <tr><th>Asistente</th><th>Qué hace</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>Economía</strong></td><td>Arma una gacetilla diaria con datos oficiales y detecta anomalías.</td></tr>
          <tr><td><strong>Políticas Públicas</strong></td><td>Monitorea el Boletín Oficial y conecta normas nuevas con informes previos de LyP.</td></tr>
          <tr><td><strong>Desarrollo Humano</strong></td><td>Lee informes y los cruza con fichas de LyP existentes.</td></tr>
          <tr><td><strong>Desarrollo Institucional</strong></td><td>Investiga donantes potenciales y arma un perfil con score de fit.</td></tr>
          <tr><td><strong>Administración</strong></td><td>Lee facturas, identifica al proveedor y prepara el asiento contable.</td></tr>
          <tr><td><strong>Comunicación</strong></td><td>Escanea medios y detecta menciones a LyP, clasificadas por relevancia y tono.</td></tr>
        </tbody>
      </table>
      <p>
        Cada asistente tiene su <a href="/docs">guía propia</a> con más detalle.
      </p>

      <h2>Cuánto costaría operarlos</h2>
      <p>
        Las cifras siguientes son estimaciones para un escenario de uso típico. Cada uso de un
        asistente —cada gacetilla, cada factura procesada, cada clipping— consume crédito de la
        cuenta de Anthropic. Los precios oficiales por modelo se publican en{" "}
        <a href="https://www.anthropic.com/pricing" target="_blank" rel="noopener noreferrer">anthropic.com/pricing</a>.
      </p>

      <h3>Costo por uso</h3>
      <table>
        <thead><tr><th>Asistente</th><th>Costo aproximado por uso</th></tr></thead>
        <tbody>
          <tr><td>Economía</td><td>USD 1.00 — 2.50</td></tr>
          <tr><td>Políticas Públicas</td><td>USD 1.00 — 2.50</td></tr>
          <tr><td>Desarrollo Humano</td><td>USD 0.20 — 0.50</td></tr>
          <tr><td>Desarrollo Institucional</td><td>USD 0.30 — 0.70</td></tr>
          <tr><td>Administración</td><td>USD 0.02 — 0.10 por factura</td></tr>
          <tr><td>Comunicación</td><td>USD 0.30 — 0.80</td></tr>
        </tbody>
      </table>

      <h3>Proyección mensual (uso moderado)</h3>
      <table>
        <thead><tr><th>Asistente</th><th>Frecuencia esperada</th><th>Costo mensual estimado</th></tr></thead>
        <tbody>
          <tr><td>Economía</td><td>Uso diario por el equipo</td><td>USD 30 — 60</td></tr>
          <tr><td>Políticas Públicas</td><td>Monitoreo diario + comparativas</td><td>USD 30 — 80</td></tr>
          <tr><td>Desarrollo Humano</td><td>Recolección continua + consultas</td><td>USD 10 — 30</td></tr>
          <tr><td>Desarrollo Institucional</td><td>~20 reportes por mes</td><td>USD 5 — 15</td></tr>
          <tr><td>Administración</td><td>~150 facturas por mes</td><td>USD 3 — 10</td></tr>
          <tr><td>Comunicación</td><td>Barridos diarios + clasificación de menciones</td><td>USD 20 — 50</td></tr>
          <tr><td><strong>Total</strong></td><td></td><td><strong>USD 100 — 250 / mes</strong></td></tr>
        </tbody>
      </table>
      <p style={{ fontSize: ".88rem", color: "#4d5366", fontStyle: "italic", marginTop: "-.4rem" }}>
        Los rangos asumen uso típico. Adopción intensiva o monitoreo continuo de alta frecuencia
        pueden sumar 30–50% adicional.
      </p>

      <div className="callout">
        <strong>Cómo se controla el gasto.</strong> El{" "}
        <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">panel de Anthropic</a>{" "}
        muestra el costo acumulado en tiempo real y permite fijar un tope mensual. Si se llega al
        tope, los asistentes dejan de responder hasta el mes siguiente. No hay facturación sorpresa.
      </div>

      <h2>Si se decide no continuar</h2>
      <p>
        No hay contratos anuales ni costos de salida. Si en algún momento se deja de usar los
        asistentes, simplemente no se paga más. Todo el trabajo de configuración queda guardado y
        se puede reactivar cuando se quiera.
      </p>

      <h2>Para profundizar</h2>
      <ul>
        <li>Cómo trabaja el equipo con los asistentes en el día a día → <a href="/docs/mejores-practicas">Mejores prácticas</a>.</li>
        <li>Detalle de cada asistente y cómo crearlos → <a href="/docs">índice de guías por asistente</a>.</li>
      </ul>
    </DocPage>
  );
}
