"use client";

import { useState, useRef, ReactNode } from "react";

type Props = {
  crumb: string;
  title: string;
  filename: string;
  children: ReactNode;
};

/**
 * Wraps a doc page with toolbar (breadcrumb + download button) and the article element.
 * Download triggers html2pdf.js client-side on the article DOM, which honors @media print CSS.
 */
export function DocPage({ crumb, title, filename, children }: Props) {
  const articleRef = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);

  async function downloadPdf() {
    if (!articleRef.current) return;
    setBusy(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const el = articleRef.current;
      el.classList.add("pdf-export");
      // html2pdf.js's .d.ts types are narrower than its runtime API
      // (notably `pagebreak` and the `.set().from().save()` chain are
      // missing). Cast to any to use the full option set.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (html2pdf() as any)
        .set({
          margin: [12, 14, 16, 14],
          filename: `${filename}.pdf`,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: {
            mode: ["css", "legacy"],
            avoid: ["tr", "thead", "h1", "h2", "h3", "table", "pre", ".callout", ".copyable-snippet", "li", ".pdf-keep"],
            before: ".pdf-break-before",
            after: ".pdf-break-after",
          },
        })
        .from(el)
        .save();
      el.classList.remove("pdf-export");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="docs-toolbar">
        <div className="crumbs">
          Documentación · <strong>{crumb}</strong>
        </div>
        <button className="download" onClick={downloadPdf} disabled={busy}>
          {busy ? "Generando…" : "↓ Descargar PDF"}
        </button>
      </div>
      <article className="doc" ref={articleRef}>
        <div className="pdf-header">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lyp-iso.png" alt="Libertad y Progreso" />
          <div className="meta">
            Fundación Libertad y Progreso<br />
            {title}
          </div>
        </div>
        {children}
        <div className="pdf-footer">
          Fundación Libertad y Progreso · Asistentes con IA · {new Date().getFullYear()}
        </div>
      </article>
    </>
  );
}
