"use client";

import { StatusReel } from "./StatusReel";

import { useEffect, useRef, useState } from "react";

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "html_chunk"; content: string }
  | { type: "done" }
  | { type: "error"; message: string };

/* Gacetilla styles — scoped to `.gacetilla-mount` so they live alongside the
 * dark-theme app shell without conflicting. The mount is the source of truth
 * both for visible display and for PDF capture (mirrors DocPage's pattern:
 * a normally-rendered visible element + ref → html2pdf, which is the only
 * approach that produces non-blank captures in this project). */
const GACETILLA_STYLES = `
.gacetilla-mount {
  --g-ink: #14161d;
  --g-ink-soft: #4d5366;
  --g-paper: #fbf8f1;
  --g-rule: #d8cfb8;
  --g-accent: #d31f2c;
  --g-accent-soft: #f5e3df;
  --g-up: #d31f2c;
  --g-down: #2c7a4b;
  --g-flat: #6f7588;
  --g-serif: "Tiempos Headline", "Charter", "Iowan Old Style", Georgia, serif;
  --g-sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
  background: var(--g-paper);
  color: var(--g-ink);
  font-family: var(--g-serif);
  font-size: 16px;
  line-height: 1.55;
  /* Absolute positioning inside the relatively-positioned .output-frame
   * is the only height constraint that reliably works through the flex/grid
   * chain (slide → grid → split-right flex → output-frame flex → mount).
   * Flex+min-height:0 alone wasn't constraining the mount in this stack. */
  position: absolute;
  inset: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: thin;
  scrollbar-color: var(--g-rule) transparent;
}
.gacetilla-mount::-webkit-scrollbar { width: 8px; }
.gacetilla-mount::-webkit-scrollbar-track { background: transparent; }
.gacetilla-mount::-webkit-scrollbar-thumb { background: var(--g-rule); border-radius: 4px; }
.gacetilla-mount, .gacetilla-mount * { box-sizing: border-box; }
.gacetilla-mount article.gacetilla { max-width: 880px; margin: 0 auto; padding: 2.5rem 2.8rem; }
.gacetilla-mount header.hero { border-top: 4px solid var(--g-ink); padding-top: 1.2rem; margin-bottom: 2rem; }
.gacetilla-mount .kicker { font-family: var(--g-sans); text-transform: uppercase; letter-spacing: .22em; font-size: .68rem; font-weight: 700; color: var(--g-accent); margin: 0 0 .8rem; }
.gacetilla-mount .kicker::before { content: none; }
.gacetilla-mount header.hero h1 { font-family: var(--g-serif); font-size: clamp(1.6rem, 2.8vw, 2.4rem); line-height: 1.1; letter-spacing: -0.015em; margin: 0 0 .8rem; color: var(--g-ink); max-width: none; }
.gacetilla-mount .dateline { font-family: var(--g-sans); font-size: .76rem; color: var(--g-ink-soft); margin: 0; text-transform: uppercase; letter-spacing: .1em; }
.gacetilla-mount section.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: 0 0 2.4rem; padding: 1.2rem 0; border-top: 1px solid var(--g-rule); border-bottom: 1px solid var(--g-rule); }
.gacetilla-mount .kpi { display: flex; flex-direction: column; gap: .3rem; padding: 0 .3rem; position: relative; }
.gacetilla-mount .kpi:not(:last-child)::after { content: ""; position: absolute; right: -.5rem; top: 10%; bottom: 10%; width: 1px; background: var(--g-rule); }
.gacetilla-mount .kpi .value { font-family: var(--g-serif); font-size: clamp(1.4rem, 2vw, 1.8rem); font-weight: 700; letter-spacing: -.02em; color: var(--g-ink); line-height: 1; }
.gacetilla-mount .kpi .label { font-family: var(--g-sans); font-size: .7rem; color: var(--g-ink-soft); text-transform: uppercase; letter-spacing: .08em; margin-top: .2rem; }
.gacetilla-mount .kpi .trend { font-family: var(--g-sans); font-size: .76rem; font-weight: 600; margin-top: .25rem; }
.gacetilla-mount .kpi .trend.up { color: var(--g-up); }
.gacetilla-mount .kpi .trend.down { color: var(--g-down); }
.gacetilla-mount .kpi .trend.flat { color: var(--g-flat); }
.gacetilla-mount section.lead, .gacetilla-mount section.sepa-block, .gacetilla-mount section.tesoro-block { margin: 0 0 1.8rem; padding-top: 1.2rem; border-top: 1px solid var(--g-rule); }
.gacetilla-mount section h2 { font-family: var(--g-sans); font-size: .76rem; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: var(--g-accent); margin: 0 0 .8rem; max-width: none; }
.gacetilla-mount section p { margin: 0 0 .9rem; color: var(--g-ink); font-size: .95rem; }
.gacetilla-mount section p strong { font-weight: 700; background: linear-gradient(transparent 60%, var(--g-accent-soft) 60%); padding: 0 .12em; }
.gacetilla-mount table.movers { width: 100%; border-collapse: collapse; font-family: var(--g-sans); font-size: .82rem; margin-top: .6rem; }
.gacetilla-mount table.movers th { text-align: left; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; font-size: .65rem; color: var(--g-ink-soft); padding: .4rem .6rem; border-bottom: 1px solid var(--g-rule); }
.gacetilla-mount table.movers td { padding: .55rem .6rem; border-bottom: 1px solid #ebe5d4; }
.gacetilla-mount table.movers td.up { color: var(--g-up); font-weight: 700; }
.gacetilla-mount table.movers td.down { color: var(--g-down); font-weight: 700; }
.gacetilla-mount aside.nota { margin-top: 1.6rem; padding: .9rem 1.1rem; background: #fff7d6; border-left: 3px solid #c19a00; font-family: var(--g-sans); font-size: .82rem; color: #6c5500; }
.gacetilla-mount footer { margin-top: 2.4rem; padding-top: 1rem; border-top: 1px solid var(--g-rule); }
.gacetilla-mount footer .fuente { font-family: var(--g-sans); font-size: .72rem; color: var(--g-ink-soft); font-style: italic; margin: 0; }
/* Page-break hints used during html2pdf capture (.pdf-export added then).
 * Swaps absolute positioning back to static with natural dimensions so the
 * cloned element html2canvas creates internally has real width/height
 * (absolute+inset:0 on the source produces 0×0 clones = blank PDF). */
.gacetilla-mount.pdf-export {
  position: static;
  inset: auto;
  width: 880px;
  height: auto;
  overflow: visible;
}
/* Compact the gacetilla a touch during PDF export so the content fits on
 * one A4 page instead of spilling 2-3cm onto a near-empty second page. */
.gacetilla-mount.pdf-export article.gacetilla { padding: 1.6rem 2rem; max-width: none; }
.gacetilla-mount.pdf-export header.hero { padding-top: .8rem; margin-bottom: 1.2rem; }
.gacetilla-mount.pdf-export header.hero h1 { font-size: 1.85rem; margin-bottom: .5rem; }
.gacetilla-mount.pdf-export section.kpis { margin-bottom: 1.4rem; padding: .8rem 0; }
.gacetilla-mount.pdf-export section.lead,
.gacetilla-mount.pdf-export section.sepa-block,
.gacetilla-mount.pdf-export section.tesoro-block { margin-bottom: 1.1rem; padding-top: .8rem; }
.gacetilla-mount.pdf-export section h2 { margin-bottom: .5rem; }
.gacetilla-mount.pdf-export section p { margin-bottom: .55rem; font-size: .9rem; line-height: 1.45; }
.gacetilla-mount.pdf-export table.movers { margin-top: .4rem; font-size: .78rem; }
.gacetilla-mount.pdf-export table.movers th,
.gacetilla-mount.pdf-export table.movers td { padding: .35rem .5rem; }
.gacetilla-mount.pdf-export aside.nota { margin-top: 1rem; padding: .7rem 1rem; }
.gacetilla-mount.pdf-export footer { margin-top: 1.4rem; padding-top: .7rem; }
/* Only keep tight blocks together. Section-level break-inside:avoid forced
 * full sections to jump to the next page, leaving big visual gaps. Sections
 * are allowed to split; their contents (table rows, KPI cards) are not. */
.gacetilla-mount.pdf-export section.kpis,
.gacetilla-mount.pdf-export table.movers,
.gacetilla-mount.pdf-export table.movers tr,
.gacetilla-mount.pdf-export aside.nota { break-inside: avoid; page-break-inside: avoid; }
.gacetilla-mount.pdf-export header.hero h1,
.gacetilla-mount.pdf-export section h2 { break-after: avoid; page-break-after: avoid; }
`;

export function EconomiaSlide() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [gacetillaHtml, setGacetillaHtml] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);

  // Populate the gacetilla mount via parsed nodes (avoids innerHTML).
  // The mount is the live, visible source of truth — same pattern as
  // DocPage's article element, which is the only setup that produces
  // non-blank PDF captures with html2pdf in this project.
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
    if (!gacetillaHtml) return;
    const parsed = new DOMParser().parseFromString(gacetillaHtml, "text/html");
    Array.from(parsed.body.childNodes).forEach((n) => el.appendChild(n));
  }, [gacetillaHtml]);

  async function runAgent(replay = false) {
    setRunning(true);
    setStatus([]);
    setGacetillaHtml("");

    const url = replay ? "/api/agents/economia/run?replay=true" : "/api/agents/economia/run";
    const res = await fetch(url, { method: "POST" });
    if (!res.body) {
      setStatus((s) => [...s, "✗ no stream"]);
      setRunning(false);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const json = line.slice(5).trim();
        if (!json) continue;
        try {
          const evt = JSON.parse(json) as StreamEvent;
          if (evt.type === "status") setStatus((s) => [...s, evt.message]);
          else if (evt.type === "html_chunk") setGacetillaHtml((h) => h + evt.content);
          else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch {
          /* ignore */
        }
      }
    }
    setRunning(false);
  }

  async function downloadPdf() {
    if (!gacetillaHtml || running || pdfBusy) return;
    const el = mountRef.current;
    if (!el) return;
    setPdfBusy(true);

    const today = new Date().toISOString().slice(0, 10);
    const filename = `gacetilla-lyp-${today}.pdf`;

    // Capture pattern: temporarily move the mount to document.body so it's
    // free of the slide's flex/overflow constraints (which were clipping
    // height and forcing single-page PDFs). We DON'T move it off-screen —
    // off-screen positioning produced blank captures earlier in this file's
    // history. The pdf-busy overlay covers the brief on-screen reposition.
    const originalParent = el.parentNode;
    const placeholder = document.createComment("gacetilla-mount-anchor");
    el.classList.add("pdf-export");
    if (originalParent) originalParent.insertBefore(placeholder, el);
    document.body.appendChild(el);

    // Two RAFs: let the class swap + reparent settle so html2canvas reads
    // the natural content height of the gacetilla (not the constrained
    // flex-stretched height it had inside .output-frame.full).
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

    // Capture explicit dimensions: html2canvas's default windowHeight is the
    // viewport, which would clip our taller-than-viewport gacetilla and
    // produce a single-page PDF with the bottom cut off.
    const captureWidth = el.offsetWidth || 880;
    const captureHeight = el.scrollHeight;

    try {
      const html2pdf = (await import("html2pdf.js")).default;
      // html2pdf.js's .d.ts types are narrower than its runtime options
      // (notably `pagebreak` is missing). Cast through unknown to pass the
      // full set the library supports — same shape DocPage uses.
      const options = {
        margin: [12, 10, 14, 10],
        filename,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          backgroundColor: "#fbf8f1",
          useCORS: true,
          logging: false,
          width: captureWidth,
          height: captureHeight,
          windowWidth: captureWidth,
          windowHeight: captureHeight,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        // Only avoid splitting tight blocks (KPI rows, tables, headings).
        // Avoiding entire <section> elements forced any section that didn't
        // fit in the remaining page space onto the next page, leaving a big
        // gap. Sections must be splittable; their contents shouldn't be.
        pagebreak: {
          mode: ["css", "legacy"],
          avoid: ["tr", "thead", "h1", "h2", "h3", "table", ".kpi", "aside.nota"],
        },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (html2pdf() as any).set(options).from(el).save();
    } finally {
      el.classList.remove("pdf-export");
      if (originalParent && placeholder.parentNode === originalParent) {
        originalParent.insertBefore(el, placeholder);
        originalParent.removeChild(placeholder);
      }
      setPdfBusy(false);
    }
  }

  return (
    <section id="economia" className="slide economia-slide split">
      <div className="split-left">
        <p className="kicker">Economía</p>
        <h1 className="hero">
          Del dato suelto al <em>borrador listo</em>.
        </h1>
        <div className="data-chips">
          <span className="data-chip">BCRA</span>
          <span className="data-chip">INDEC</span>
          <span className="data-chip">SEPA · precios super</span>
          <span className="data-chip">Tesoro Nacional</span>
        </div>
        <div className="run-row">
          <button className="run" onClick={() => runAgent(true)} disabled={running}>
            {running ? "Trabajando…" : "Probar"}
          </button>
        </div>
        <StatusReel messages={status} />
      </div>
      <div className="split-right">
        <style>{GACETILLA_STYLES}</style>
        {gacetillaHtml ? (
          <div className="output-frame full">
            <button
              type="button"
              className="run secondary small pdf-float"
              onClick={downloadPdf}
              disabled={running || pdfBusy}
              aria-label="Descargar PDF"
            >
              {pdfBusy ? "Generando…" : "↓ PDF"}
            </button>
            <div ref={mountRef} className="gacetilla-mount" />
          </div>
        ) : (
          <div className="output-placeholder">
            <span>El borrador aparece acá.</span>
          </div>
        )}
      </div>
      {pdfBusy ? (
        <div className="pdf-busy-overlay" aria-live="polite">
          <div className="pdf-busy-card">
            <span className="pdf-busy-spinner" aria-hidden="true" />
            Generando PDF…
          </div>
        </div>
      ) : null}
    </section>
  );
}
