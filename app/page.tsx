import { EconomiaSlide } from "./components/EconomiaSlide";

export default function Home() {
  return (
    <main className="deck">
      <section className="slide">
        <p className="kicker">Taller AI Agents — Fundación Libertad y Progreso</p>
        <h1>Seis flujos. Seis agentes. Una sola infraestructura.</h1>
        <p>
          En las próximas slides vas a ver, en vivo, cómo cada departamento puede delegarle
          trabajo repetitivo a un agente de IA. Cada demo trae datos reales de fuentes
          públicas en el momento — nada está pre-grabado.
        </p>
      </section>

      <section className="slide">
        <p className="kicker">Cómo está construido</p>
        <h2>Anthropic Managed Agents + un repositorio que se hereda</h2>
        <p>
          Toda la infraestructura corre sobre Claude Managed Agents — el servicio gestionado
          de Anthropic. Cada agente vive en este repositorio: prompts, herramientas, configs,
          ejemplos. Cualquier desarrollador futuro hace <code>git clone</code> y deploya con
          su propia API key.
        </p>
      </section>

      <EconomiaSlide />

      <section className="slide">
        <p className="kicker">Próximos agentes</p>
        <h2>Políticas Públicas, Desarrollo Humano, Desarrollo Institucional, Administración, Comunicación</h2>
        <p>Cada uno con su flujo concreto, identificado a partir del cuestionario que respondió el equipo.</p>
      </section>
    </main>
  );
}
