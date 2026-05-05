import Link from "next/link";

const TILES = [
  {
    href: "/docs/ejecutiva",
    tag: "Para dirección",
    title: "Guía ejecutiva",
    blurb: "Qué se necesita para implementar, qué hace cada asistente y cuánto costaría operarlos por mes.",
  },
  {
    href: "/docs/mejores-practicas",
    tag: "Para todo el equipo",
    title: "Mejores prácticas",
    blurb: "Cómo escribirle a un agente para que devuelva lo que necesitás. Aplicable a cualquier área.",
  },
  {
    href: "/docs/tecnica",
    tag: "Handoff técnico",
    title: "Guía técnica",
    blurb: "Para un desarrollador o un asistente de programación con IA que tenga que mantener o extender el repo.",
  },
];

const AGENTES = [
  { slug: "economia", title: "Economía", area: "Equipo macro / newsletter" },
  { slug: "politicas-publicas", title: "Políticas Públicas", area: "Monitoreo BORA / corpus" },
  { slug: "desarrollo-humano", title: "Desarrollo Humano", area: "Investigación / policy memos" },
  { slug: "desarrollo-institucional", title: "Desarrollo Institucional", area: "Fundraising / donor research" },
  { slug: "administracion", title: "Administración", area: "Carga Contabilium / facturas" },
  { slug: "comunicacion", title: "Comunicación", area: "Clipping / menciones de prensa" },
];

export default function DocsIndex() {
  return (
    <div className="docs-index">
      <div className="docs-toolbar">
        <div className="crumbs">Documentación · <strong>Índice</strong></div>
      </div>
      <article className="doc">
        <p className="kicker">Fundación Libertad y Progreso</p>
        <h1>Documentación de los asistentes con IA</h1>
        <p className="subtitle">
          Seis asistentes, uno por área de la Fundación. Esta documentación explica qué hace cada uno,
          cómo se usa, cuánto cuesta operarlo y cómo replicarlo o extenderlo.
        </p>

        <h2>General</h2>
        <div className="doc-tiles">
          {TILES.map((t) => (
            <Link key={t.href} href={t.href} className="doc-tile">
              <span className="tag">{t.tag}</span>
              <h3>{t.title}</h3>
              <p>{t.blurb}</p>
            </Link>
          ))}
        </div>

        <h2>Guías por agente</h2>
        <div className="doc-tiles">
          {AGENTES.map((a) => (
            <Link key={a.slug} href={`/docs/agentes/${a.slug}`} className="doc-tile">
              <span className="tag">{a.area}</span>
              <h3>{a.title}</h3>
              <p>Qué hace, qué fuentes usa, ejemplo concreto y cómo recrearlo en una cuenta nueva.</p>
            </Link>
          ))}
        </div>

        <div className="callout info">
          <strong>¿Sos un asistente de programación con IA leyendo este repo?</strong> Empezá por{" "}
          <Link href="/docs/tecnica">la guía técnica</Link>. Después leé{" "}
          <code>agents/&lt;area&gt;/config.ts</code> y <code>agents/&lt;area&gt;/skill/SKILL.md</code> de
          uno cualquiera para entender el patrón.
        </div>
      </article>
    </div>
  );
}
