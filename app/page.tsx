import Link from "next/link";
import { Deck } from "./components/Deck";
import { EconomiaSlide } from "./components/EconomiaSlide";
import { PoliticasPublicasSlide } from "./components/PoliticasPublicasSlide";
import { DesarrolloHumanoSlide } from "./components/DesarrolloHumanoSlide";
import { AdministracionSlide } from "./components/AdministracionSlide";
import { DesarrolloInstitucionalSlide } from "./components/DesarrolloInstitucionalSlide";
import { ComunicacionSlide } from "./components/ComunicacionSlide";

export default function Home() {
  return (
    <Deck>
      <section className="slide hero-slide">
        <div className="hero-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="Libertad y Progreso" />
          <span className="x">×<b> AI</b></span>
        </div>
        <h1 className="hero">
          La <em>próxima etapa</em> de la fundación LyP.
        </h1>
        <Link href="/docs" className="slide-docs-link" aria-label="Documentación">Documentación →</Link>
      </section>

      <section className="slide team-slide">
        <h1 className="hero">
          Un equipo virtual que hace el <em>trabajo aburrido</em>.
        </h1>
        <p className="lead">
          Ustedes se pueden concentrar en lo que marca la diferencia.
        </p>
        <div className="team-grid">
          <a href="#economia" className="team-card team-economia">
            <div className="team-num">01</div>
            <div className="team-name">Economía</div>
            <div className="team-desc">El cronista de los datos.</div>
          </a>
          <a href="#politicas-publicas" className="team-card team-pp">
            <div className="team-num">02</div>
            <div className="team-name">Políticas Públicas</div>
            <div className="team-desc">El comparador con memoria.</div>
          </a>
          <a href="#desarrollo-humano" className="team-card team-dh">
            <div className="team-num">03</div>
            <div className="team-name">Desarrollo Humano</div>
            <div className="team-desc">Sherlock, el investigador.</div>
          </a>
          <a href="#administracion" className="team-card team-adm">
            <div className="team-num">04</div>
            <div className="team-name">Administración</div>
            <div className="team-desc">El que cierra los números.</div>
          </a>
          <a href="#desarrollo-institucional" className="team-card team-di">
            <div className="team-num">05</div>
            <div className="team-name">Desarrollo Institucional</div>
            <div className="team-desc">El cazador de aliados.</div>
          </a>
          <a href="#comunicacion" className="team-card team-com">
            <div className="team-num">06</div>
            <div className="team-name">Comunicación</div>
            <div className="team-desc">El radar de la prensa.</div>
          </a>
        </div>
      </section>

      <EconomiaSlide />

      <PoliticasPublicasSlide />

      <DesarrolloHumanoSlide />

      <AdministracionSlide />

      <DesarrolloInstitucionalSlide />

      <ComunicacionSlide />

      <section className="slide hero-slide cierre-slide">
        <div className="hero-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="Libertad y Progreso" />
          <span className="x">×<b> AI</b></span>
        </div>
        <h1 className="hero">
          Seis tareas. <em>Un equipo</em>.
        </h1>
        <p className="lead">Bienvenidos al futuro.</p>
        <Link href="/docs" className="slide-docs-link" aria-label="Documentación">Documentación →</Link>
      </section>
    </Deck>
  );
}
