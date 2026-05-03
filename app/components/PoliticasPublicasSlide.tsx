"use client";

import { useState } from "react";

type Match = {
  ficha_id: string;
  ficha_titulo: string;
  ficha_fecha?: string;
  nivel: "alto" | "parcial" | "contextual" | "ninguno";
  score: number;
  razon: string;
  coincidencias: string[];
  diferencias: string[];
};

type Card = {
  tipo: string;
  numero: string;
  organismo: string;
  fecha: string;
  sumario: string;
  url: string;
  nivel: "alto" | "parcial" | "contextual" | "ninguno";
  score: number;
  razon: string;
  matches: Match[];
};

type Payload = {
  fecha: string;
  total: number;
  con_match: number;
  alto: number;
  parcial: number;
  contextual: number;
  cards: Card[];
};

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "cards"; payload: Payload }
  | { type: "done" }
  | { type: "error"; message: string };

const NIVEL_LABEL: Record<Card["nivel"], string> = {
  alto: "Alto",
  parcial: "Parcial",
  contextual: "Contextual",
  ninguno: "Sin coincidencia",
};

export function PoliticasPublicasSlide() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [data, setData] = useState<Payload | null>(null);
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  async function runAgent() {
    setRunning(true);
    setStatus([]);
    setData(null);
    setOpenIdx(null);
    const res = await fetch("/api/agents/politicas-publicas/run", { method: "POST" });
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
          else if (evt.type === "cards") setData(evt.payload);
          else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch { /* ignore */ }
      }
    }
    setRunning(false);
  }

  return (
    <section className="slide pp-slide split">
      <div className="split-left">
        <p className="kicker">Agente 2 — Políticas Públicas</p>
        <h1 className="hero">
          Toda norma nueva, cruzada con el <em>corpus LyP</em>.
        </h1>
        <p className="lead">
          El agente lee los decretos del día en el Boletín Oficial y los compara con las
          propuestas que la fundación viene haciendo. Te dice cuáles coinciden, en qué
          medida, y dónde están las diferencias.
        </p>
        <div className="run-row">
          <button className="run" onClick={() => runAgent()} disabled={running}>
            {running ? "Trabajando…" : "Probar"}
          </button>
        </div>
        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
        {data && (
          <div className="pp-summary">
            <div><strong>{data.total}</strong> decretos analizados</div>
            <div><strong>{data.con_match}</strong> coinciden con propuestas LyP</div>
            <div className="pp-pills">
              {data.alto > 0 && <span className="pp-pill alto">{data.alto} alto</span>}
              {data.parcial > 0 && <span className="pp-pill parcial">{data.parcial} parcial</span>}
              {data.contextual > 0 && <span className="pp-pill contextual">{data.contextual} contextual</span>}
            </div>
          </div>
        )}
      </div>
      <div className="split-right pp-right">
        {data ? (
          <div className="pp-accordion">
            {data.cards.map((card, i) => (
              <article
                key={`${card.tipo}-${card.numero}-${i}`}
                className={`pp-tile pp-${card.nivel} ${openIdx === i ? "open" : ""}`}
              >
                <header
                  className="pp-tile-header"
                  onClick={(e) => {
                    const wasClosed = openIdx !== i;
                    setOpenIdx(wasClosed ? i : null);
                    if (wasClosed) {
                      // Scroll inside the accordion only (not the page deck)
                      // so the expanded body has room and isn't clipped.
                      const tile = e.currentTarget.parentElement as HTMLElement;
                      const accordion = tile.closest(".pp-accordion") as HTMLElement | null;
                      if (accordion) {
                        requestAnimationFrame(() => {
                          accordion.scrollTo({
                            top: tile.offsetTop - accordion.offsetTop,
                            behavior: "smooth",
                          });
                        });
                      }
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="pp-tile-meta">
                    <span className={`pp-badge pp-badge-${card.nivel}`}>{NIVEL_LABEL[card.nivel]}</span>
                    <span className="pp-tipo">{card.tipo} {card.numero}</span>
                    <span className="pp-organismo">{card.organismo}</span>
                  </div>
                  <div className="pp-tile-summary">
                    {card.sumario}
                  </div>
                  {card.nivel !== "ninguno" && (
                    <div className="pp-tile-score">
                      <span className="pp-score-num">{card.score}</span>
                      <span className="pp-score-of">/100</span>
                    </div>
                  )}
                  <div className="pp-tile-toggle">{openIdx === i ? "−" : "+"}</div>
                </header>
                {openIdx === i && (
                  <div className="pp-tile-body">
                    {card.matches.length === 0 ? (
                      <p className="pp-empty">Sin coincidencias en el corpus LyP.</p>
                    ) : (
                      card.matches.map((m, j) => (
                        <div key={j} className="pp-match">
                          <h4>
                            <span className={`pp-badge pp-badge-${m.nivel}`}>{NIVEL_LABEL[m.nivel]}</span>{" "}
                            {m.ficha_titulo}
                            {m.ficha_fecha && <em> · {m.ficha_fecha}</em>}
                          </h4>
                          <p className="pp-razon">{m.razon}</p>
                          {m.coincidencias.length > 0 && (
                            <div className="pp-list">
                              <h5>Coincidencias</h5>
                              <ul>{m.coincidencias.map((c, k) => <li key={k}>{c}</li>)}</ul>
                            </div>
                          )}
                          {m.diferencias.length > 0 && (
                            <div className="pp-list">
                              <h5>Diferencias</h5>
                              <ul>{m.diferencias.map((c, k) => <li key={k}>{c}</li>)}</ul>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    <a href={card.url} target="_blank" rel="noopener noreferrer" className="pp-source">
                      Ver en Boletín Oficial →
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="output-placeholder">
            <span>Las normas del día aparecen acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
