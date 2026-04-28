import { Deck } from "./components/Deck";
import { EconomiaSlide } from "./components/EconomiaSlide";

export default function Home() {
  return (
    <Deck>
      <section className="slide hero-slide">
        <div className="hero-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="Libertad y Progreso" />
          <span className="x">×<b> Asistentes con IA</b></span>
        </div>
        <p className="kicker">Taller — 13 de mayo de 2026</p>
        <h1 className="hero">
          Seis tareas distintas. Un asistente para <em>cada una</em>.
        </h1>
        <p className="lead">
          Cada slide muestra una demo en vivo: el asistente busca datos reales y los entrega
          ordenados. Usá las flechas del teclado para avanzar.
        </p>
      </section>

      <section className="slide">
        <p className="kicker">La idea</p>
        <h2>Un equipo virtual que repite el trabajo aburrido.</h2>
        <p className="lead">
          Cada asistente recibe instrucciones por escrito, busca la información donde corresponde,
          y arma el primer borrador. El equipo dedica el tiempo a revisar y decidir, no a copiar y
          pegar.
        </p>
        <div className="pill-row">
          <span className="pill active">6 áreas</span>
          <span className="pill">datos públicos en tiempo real</span>
          <span className="pill">borradores listos para revisar</span>
        </div>
      </section>

      <EconomiaSlide />

      <section className="slide">
        <p className="kicker">Próximo</p>
        <h2>Políticas Públicas — el lector de leyes.</h2>
        <p className="lead">
          Mira cada nueva ley, decreto o proyecto, y la compara con lo que la fundación ya
          propuso. Si hay coincidencias, arma el resumen para entregarle al diputado.
        </p>
      </section>

      <section className="slide">
        <p className="kicker">Próximo</p>
        <h2>Investigación — el archivero.</h2>
        <p className="lead">
          Recolecta papers y estudios académicos, explica el contexto en el que fueron escritos.
          La interpretación final queda en manos del equipo.
        </p>
      </section>

      <section className="slide">
        <p className="kicker">Después siguen</p>
        <h2>Donantes, comprobantes y prensa.</h2>
        <p className="lead">
          Tres asistentes más: uno investiga potenciales donantes, otro lee facturas y las carga
          al sistema contable, y el último monitorea menciones en medios.
        </p>
      </section>
    </Deck>
  );
}
