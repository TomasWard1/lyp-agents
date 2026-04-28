"use client";

import { useMemo, useState } from "react";

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "html_chunk"; content: string }
  | { type: "done" }
  | { type: "error"; message: string };

const GACETILLA_STYLES = `
:root {
  --ink: #14161d;
  --ink-soft: #4d5366;
  --paper: #fbf8f1;
  --rule: #d8cfb8;
  --accent: #d31f2c;
  --accent-soft: #f5e3df;
  --up: #d31f2c;
  --down: #2c7a4b;
  --flat: #6f7588;
  --serif: "Tiempos Headline", "Charter", "Iowan Old Style", Georgia, serif;
  --sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: var(--paper); color: var(--ink); font-family: var(--serif); font-size: 16px; line-height: 1.55; }
article.gacetilla { max-width: 880px; margin: 0 auto; padding: 2.5rem 2.8rem; }
header.hero { border-top: 4px solid var(--ink); padding-top: 1.2rem; margin-bottom: 2rem; }
.kicker { font-family: var(--sans); text-transform: uppercase; letter-spacing: .22em; font-size: .68rem; font-weight: 700; color: var(--accent); margin: 0 0 .8rem; }
header.hero h1 { font-family: var(--serif); font-size: clamp(1.6rem, 2.8vw, 2.4rem); line-height: 1.1; letter-spacing: -0.015em; margin: 0 0 .8rem; color: var(--ink); }
.dateline { font-family: var(--sans); font-size: .76rem; color: var(--ink-soft); margin: 0; text-transform: uppercase; letter-spacing: .1em; }
section.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: 0 0 2.4rem; padding: 1.2rem 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.kpi { display: flex; flex-direction: column; gap: .3rem; padding: 0 .3rem; position: relative; }
.kpi:not(:last-child)::after { content: ""; position: absolute; right: -.5rem; top: 10%; bottom: 10%; width: 1px; background: var(--rule); }
.kpi .value { font-family: var(--serif); font-size: clamp(1.4rem, 2vw, 1.8rem); font-weight: 700; letter-spacing: -.02em; color: var(--ink); line-height: 1; }
.kpi .label { font-family: var(--sans); font-size: .7rem; color: var(--ink-soft); text-transform: uppercase; letter-spacing: .08em; margin-top: .2rem; }
.kpi .trend { font-family: var(--sans); font-size: .76rem; font-weight: 600; margin-top: .25rem; }
.kpi .trend.up { color: var(--up); }
.kpi .trend.down { color: var(--down); }
.kpi .trend.flat { color: var(--flat); }
section.lead, section.sepa-block, section.tesoro-block { margin: 0 0 1.8rem; padding-top: 1.2rem; border-top: 1px solid var(--rule); }
section h2 { font-family: var(--sans); font-size: .76rem; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: var(--accent); margin: 0 0 .8rem; }
section p { margin: 0 0 .9rem; color: var(--ink); font-size: .95rem; }
section p strong { font-weight: 700; background: linear-gradient(transparent 60%, var(--accent-soft) 60%); padding: 0 .12em; }
table.movers { width: 100%; border-collapse: collapse; font-family: var(--sans); font-size: .82rem; margin-top: .6rem; }
table.movers th { text-align: left; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; font-size: .65rem; color: var(--ink-soft); padding: .4rem .6rem; border-bottom: 1px solid var(--rule); }
table.movers td { padding: .55rem .6rem; border-bottom: 1px solid #ebe5d4; }
table.movers td.up { color: var(--up); font-weight: 700; }
table.movers td.down { color: var(--down); font-weight: 700; }
aside.nota { margin-top: 1.6rem; padding: .9rem 1.1rem; background: #fff7d6; border-left: 3px solid #c19a00; font-family: var(--sans); font-size: .82rem; color: #6c5500; }
footer { margin-top: 2.4rem; padding-top: 1rem; border-top: 1px solid var(--rule); }
footer .fuente { font-family: var(--sans); font-size: .72rem; color: var(--ink-soft); font-style: italic; margin: 0; }
@media print {
  body { background: #fff; }
  article.gacetilla { padding: 0; }
}
`;

export function EconomiaSlide() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [gacetillaHtml, setGacetillaHtml] = useState("");

  const srcDoc = useMemo(() => {
    if (!gacetillaHtml) return "";
    return `<!doctype html><html><head><meta charset="utf-8"><style>${GACETILLA_STYLES}</style></head><body>${gacetillaHtml}</body></html>`;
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
    if (!gacetillaHtml || running) return;

    const today = new Date().toISOString().slice(0, 10);
    const filename = `gacetilla-lyp-${today}.pdf`;

    // Build a hidden container in the page DOM. We can't reach into the
    // sandboxed iframe, so we mount the HTML off-screen and feed the element
    // to html2pdf. DOMParser keeps us away from raw innerHTML assignments.
    const container = document.createElement("div");
    container.style.cssText =
      "position:fixed;left:-10000px;top:0;width:880px;background:#fbf8f1;";

    const styleEl = document.createElement("style");
    styleEl.appendChild(document.createTextNode(GACETILLA_STYLES));
    container.appendChild(styleEl);

    const parsed = new DOMParser().parseFromString(gacetillaHtml, "text/html");
    const wrapper = document.createElement("div");
    Array.from(parsed.body.childNodes).forEach((n) => wrapper.appendChild(n));
    container.appendChild(wrapper);

    document.body.appendChild(container);

    try {
      const html2pdf = (await import("html2pdf.js")).default;
      await html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, backgroundColor: "#fbf8f1", useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(container)
        .save();
    } finally {
      document.body.removeChild(container);
    }
  }

  return (
    <section className="slide economia-slide split">
      <div className="split-left">
        <p className="kicker">Agente 1 — Economía</p>
        <h1 className="hero">
          Del dato suelto al <em>borrador listo</em>.
        </h1>
        <p className="lead">
          El agente busca los números del Banco Central, INDEC, precios de supermercado y
          licitaciones del Tesoro. Detecta lo raro y arma un primer borrador del informe.
        </p>
        <div className="run-row">
          <button className="run" onClick={() => runAgent(true)} disabled={running}>
            {running ? "Trabajando…" : "Probar"}
          </button>
          <button
            type="button"
            className="run secondary"
            onClick={() => runAgent(false)}
            disabled={running}
          >
            En vivo
          </button>
        </div>
        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
      </div>
      <div className="split-right">
        {srcDoc ? (
          <div className="output-frame full">
            <button
              type="button"
              className="run secondary small pdf-float"
              onClick={downloadPdf}
              disabled={running}
              aria-label="Descargar PDF"
            >
              ↓ PDF
            </button>
            <iframe title="Borrador del informe" sandbox="" srcDoc={srcDoc} />
          </div>
        ) : (
          <div className="output-placeholder">
            <span>El borrador aparece acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
