"use client";

import { useMemo, useState } from "react";

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "html_chunk"; content: string }
  | { type: "done" }
  | { type: "error"; message: string };

export function EconomiaSlide() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [gacetillaHtml, setGacetillaHtml] = useState("");

  const srcDoc = useMemo(() => {
    if (!gacetillaHtml) return "";
    return `<!doctype html><html><head><meta charset="utf-8">
<style>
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
body { background: var(--paper); color: var(--ink); font-family: var(--serif); font-size: 17px; line-height: 1.55; }
article.gacetilla { max-width: 920px; margin: 0 auto; padding: 4rem 4rem 3rem; }
header.hero { border-top: 4px solid var(--ink); padding-top: 1.4rem; margin-bottom: 2.8rem; }
.kicker { font-family: var(--sans); text-transform: uppercase; letter-spacing: .22em; font-size: .72rem; font-weight: 700; color: var(--accent); margin: 0 0 1rem; }
header.hero h1 { font-family: var(--serif); font-size: clamp(2rem, 4vw, 3.2rem); line-height: 1.05; letter-spacing: -0.015em; margin: 0 0 1rem; color: var(--ink); }
.dateline { font-family: var(--sans); font-size: .82rem; color: var(--ink-soft); margin: 0; text-transform: uppercase; letter-spacing: .1em; }
section.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; margin: 0 0 3rem; padding: 1.5rem 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.kpi { display: flex; flex-direction: column; gap: .35rem; padding: 0 .5rem; position: relative; }
.kpi:not(:last-child)::after { content: ""; position: absolute; right: -.75rem; top: 10%; bottom: 10%; width: 1px; background: var(--rule); }
.kpi .value { font-family: var(--serif); font-size: clamp(1.7rem, 2.5vw, 2.2rem); font-weight: 700; letter-spacing: -.02em; color: var(--ink); line-height: 1; }
.kpi .label { font-family: var(--sans); font-size: .78rem; color: var(--ink-soft); text-transform: uppercase; letter-spacing: .08em; margin-top: .25rem; }
.kpi .trend { font-family: var(--sans); font-size: .82rem; font-weight: 600; margin-top: .35rem; }
.kpi .trend.up { color: var(--up); }
.kpi .trend.down { color: var(--down); }
.kpi .trend.flat { color: var(--flat); }
section.lead, section.sepa-block, section.tesoro-block { margin: 0 0 2.2rem; padding-top: 1.4rem; border-top: 1px solid var(--rule); }
section h2 { font-family: var(--sans); font-size: .82rem; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: var(--accent); margin: 0 0 .9rem; }
section p { margin: 0 0 1rem; color: var(--ink); }
section p strong { font-weight: 700; background: linear-gradient(transparent 60%, var(--accent-soft) 60%); padding: 0 .12em; }
table.movers { width: 100%; border-collapse: collapse; font-family: var(--sans); font-size: .9rem; margin-top: .8rem; }
table.movers th { text-align: left; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; font-size: .7rem; color: var(--ink-soft); padding: .5rem .8rem; border-bottom: 1px solid var(--rule); }
table.movers td { padding: .65rem .8rem; border-bottom: 1px solid #ebe5d4; }
table.movers td.up { color: var(--up); font-weight: 700; }
table.movers td.down { color: var(--down); font-weight: 700; }
aside.nota { margin-top: 2rem; padding: 1rem 1.2rem; background: #fff7d6; border-left: 3px solid #c19a00; font-family: var(--sans); font-size: .85rem; color: #6c5500; }
footer { margin-top: 3rem; padding-top: 1.2rem; border-top: 1px solid var(--rule); }
footer .fuente { font-family: var(--sans); font-size: .78rem; color: var(--ink-soft); font-style: italic; margin: 0; }
</style></head><body>${gacetillaHtml}</body></html>`;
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

  const showResult = !!srcDoc;

  return (
    <section className={`slide economia-slide ${showResult ? "with-result" : ""}`}>
      {!showResult && (
        <>
          <p className="kicker">Agente 1 — Economía</p>
          <h1 className="hero">
            Del dato suelto al <em>borrador listo</em>.
          </h1>
          <div className="runner">
            <p className="lead">
              El agente busca los números del Banco Central, INDEC, precios de supermercado y
              licitaciones del Tesoro. Detecta lo raro y arma un primer borrador del informe.
            </p>
            <div style={{ display: "flex", gap: ".7rem", flexWrap: "wrap" }}>
              <button className="run" onClick={() => runAgent(true)} disabled={running}>
                {running ? "Trabajando..." : "Probar"}
              </button>
              <button
                className="run secondary"
                onClick={() => runAgent(false)}
                disabled={running}
              >
                En vivo
              </button>
            </div>
            {status.length > 0 && <div className="status">{status.join("\n")}</div>}
          </div>
        </>
      )}
      {showResult && (
        <>
          <header className="result-bar">
            <p className="kicker">Agente 1 — Economía · resultado</p>
            <button
              type="button"
              className="run secondary small"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setGacetillaHtml("");
                setStatus([]);
                setRunning(false);
              }}
            >
              ↺ Volver
            </button>
          </header>
          <div className="output-frame full">
            <iframe title="Borrador del informe" sandbox="" srcDoc={srcDoc} />
          </div>
        </>
      )}
    </section>
  );
}
