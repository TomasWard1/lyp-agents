import { Deck } from "./components/Deck";
import { EconomiaSlide } from "./components/EconomiaSlide";

export default function Home() {
  return (
    <Deck>
      <section className="slide hero-slide">
        <div className="hero-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="Libertad y Progreso" />
          <span className="x">×<b> Agentes IA</b></span>
        </div>
        <p className="kicker">Taller — 13 de mayo de 2026</p>
        <h1 className="hero">
          Seis flujos. Seis <em>agentes</em>. Una infraestructura.
        </h1>
        <p className="lead">
          Cada slide es una demo en vivo. Datos reales de fuentes públicas, en el momento.
        </p>
      </section>

      <section className="slide">
        <p className="kicker">Cómo está construido</p>
        <h2>Anthropic Managed Agents + un repo que se hereda.</h2>
        <p className="lead">
          Prompts, tools y configs en git. Cualquier dev futuro hace <code>git clone</code> y
          deploya con su propia API key.
        </p>
        <div className="pill-row">
          <span className="pill active">Claude Opus 4.7</span>
          <span className="pill">Skills</span>
          <span className="pill">Sandbox cloud</span>
          <span className="pill">SSE streaming</span>
        </div>
      </section>

      <EconomiaSlide />

      <section className="slide">
        <p className="kicker">Próximo</p>
        <h2>Políticas Públicas — comparador normativo.</h2>
        <p className="lead">Mira BORA, contrasta cada normativa contra el corpus LyP, prepara el resumen ejecutivo.</p>
      </section>

      <section className="slide">
        <p className="kicker">Próximo</p>
        <h2>Desarrollo Humano — research neutral.</h2>
        <p className="lead">Material académico con su contexto ideológico de origen, antes del filtro LyP.</p>
      </section>

      <section className="slide">
        <p className="kicker">Próximo</p>
        <h2>Desarrollo Institucional, Administración, Comunicación.</h2>
        <p className="lead">Donantes, comprobantes, menciones de prensa. Un agente por cada uno.</p>
      </section>
    </Deck>
  );
}
