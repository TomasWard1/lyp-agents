import Link from "next/link";
import "./docs.css";

export const metadata = {
  title: "Documentación — Asistentes LyP",
  description: "Guías de uso, costos y handoff técnico de los asistentes con IA de Fundación Libertad y Progreso.",
};

const NAV = {
  general: [
    { href: "/docs/ejecutiva", label: "Guía ejecutiva" },
    { href: "/docs/mejores-practicas", label: "Mejores prácticas" },
    { href: "/docs/tecnica", label: "Handoff técnico" },
  ],
  agentes: [
    { href: "/docs/agentes/economia", label: "Economía" },
    { href: "/docs/agentes/politicas-publicas", label: "Políticas Públicas" },
    { href: "/docs/agentes/desarrollo-humano", label: "Desarrollo Humano" },
    { href: "/docs/agentes/desarrollo-institucional", label: "Desarrollo Institucional" },
    { href: "/docs/agentes/administracion", label: "Administración" },
    { href: "/docs/agentes/comunicacion", label: "Comunicación" },
  ],
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="docs-shell">
      <aside className="docs-sidebar">
        <Link href="/docs" className="brand" style={{ textDecoration: "none", color: "inherit" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="LyP" />
          <span>Documentación</span>
        </Link>
        <h4>General</h4>
        {NAV.general.map((l) => (
          <Link key={l.href} href={l.href}>{l.label}</Link>
        ))}
        <h4>Agentes</h4>
        {NAV.agentes.map((l) => (
          <Link key={l.href} href={l.href}>{l.label}</Link>
        ))}
        <Link href="/" className="back-home">← Volver a la presentación</Link>
      </aside>
      <main className="docs-main">{children}</main>
    </div>
  );
}
