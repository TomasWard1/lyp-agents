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
    // Sandbox the agent output in an iframe via srcdoc — same-origin reading the
    // styles from globals via inline import. The iframe `sandbox` attr blocks
    // scripts and any escape from this content even if the agent emitted them.
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      body{background:#fdfbf6;color:#1a1d24;font-family:Charter,Georgia,serif;margin:0;padding:3rem 3.5rem;}
      h1{font-size:2.2rem;margin:0 0 1.5rem;}
      h2{font-size:1.3rem;text-transform:uppercase;letter-spacing:.04em;margin:2rem 0 .6rem;}
      h3{font-size:1rem;text-transform:uppercase;letter-spacing:.06em;color:#c8302d;margin:1.6rem 0 .4rem;}
      p{font-size:1.05rem;line-height:1.6;}
      .kicker{color:#c8302d;text-transform:uppercase;letter-spacing:.18em;font-size:.8rem;font-weight:700;}
      section.numeros ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;}
      section.numeros li{padding:1rem;background:#f3eee2;border-left:4px solid #c8302d;}
      section.numeros strong{display:block;font-size:1.6rem;}
      footer .fuente{font-size:.85rem;color:#5a5d62;font-style:italic;margin-top:2rem;border-top:1px solid #d8d2c2;padding-top:.8rem;}
      table{border-collapse:collapse;width:100%;font-size:.9rem;}
      th,td{padding:.5rem .7rem;border-bottom:1px solid #d8d2c2;text-align:left;}
      details{margin-top:.8rem;}
    </style></head><body>${gacetillaHtml}</body></html>`;
  }, [gacetillaHtml]);

  async function runAgent() {
    setRunning(true);
    setStatus([]);
    setGacetillaHtml("");

    const res = await fetch("/api/agents/economia/run", { method: "POST" });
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

  return (
    <section className="slide">
      <p className="kicker">Agente 1 — Economía</p>
      <h1>De datos crudos a borrador de gacetilla, en vivo.</h1>
      <p>
        Click en el botón. El agente le pega a BCRA, INDEC, SEPA y a la página del Tesoro;
        detecta anomalías y compone un borrador de gacetilla siguiendo el formato editorial
        del equipo. El resultado aparece debajo, formateado como saldría a publicación.
      </p>

      <div className="card">
        <button className="run" onClick={runAgent} disabled={running}>
          {running ? "Corriendo agente..." : "Ejecutar agente Economía"}
        </button>
        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
      </div>

      {srcDoc && (
        <iframe
          title="Borrador de gacetilla"
          sandbox=""
          srcDoc={srcDoc}
          style={{
            width: "100%",
            height: "1100px",
            marginTop: "2rem",
            border: 0,
            borderRadius: 8,
            boxShadow: "0 30px 80px rgba(0,0,0,.45)",
          }}
        />
      )}
    </section>
  );
}
