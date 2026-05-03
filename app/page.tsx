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

      <section className="slide">
        <h1 className="hero">
          Un equipo virtual que hace el <em>trabajo aburrido</em>.
        </h1>
        <p className="lead">
          Ustedes se pueden concentrar en lo que marca la diferencia.
        </p>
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
