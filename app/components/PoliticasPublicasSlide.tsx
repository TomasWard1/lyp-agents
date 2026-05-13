"use client";

import { StatusReel } from "./StatusReel";

import { useState, useEffect } from "react";
import * as Tabs from "@radix-ui/react-tabs";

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
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (data && data.cards.length > 0 && !activeId) {
      const first = data.cards[0];
      setActiveId(`${first.tipo}-${first.numero}-0`);
    }
  }, [data, activeId]);

  async function runAgent() {
    setRunning(true);
    setStatus([]);
    setData(null);
    setActiveId("");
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
    <section id="politicas-publicas" className="slide pp-slide split">
      <div className="split-left">
        <p className="kicker">Políticas Públicas</p>
        <h1 className="hero">
          Toda norma nueva, cruzada con el <em>corpus LyP</em>.
        </h1>
        <div className="data-chips">
          <span className="data-chip">Boletín Oficial</span>
          <span className="data-chip">Corpus LyP · 17 fichas</span>
          <span className="data-chip">LLM judge</span>
        </div>
        <div className="run-row">
          <button className="run" onClick={() => runAgent()} disabled={running}>
            {running ? "Trabajando…" : "Probar"}
          </button>
        </div>
        <StatusReel messages={status} />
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
        {data && data.cards.length > 0 ? (
          <Tabs.Root
            orientation="vertical"
            value={activeId}
            onValueChange={setActiveId}
            className="pp-tabs"
          >
            <Tabs.List className="pp-tablist" aria-label="Decretos analizados">
              {data.cards.map((card, i) => {
                const id = `${card.tipo}-${card.numero}-${i}`;
                return (
                  <Tabs.Trigger key={id} value={id} className={`pp-tab pp-tab-${card.nivel}`}>
                    <span className={`pp-badge pp-badge-${card.nivel}`}>{NIVEL_LABEL[card.nivel]}</span>
                    <span className="pp-tab-title">{card.tipo} {card.numero}</span>
                    <span className="pp-tab-org">{card.organismo}</span>
                    {card.nivel !== "ninguno" && (
                      <span className="pp-tab-score">
                        <span className="pp-score-num">{card.score}</span>
                        <span className="pp-score-of">/100</span>
                      </span>
                    )}
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>

            {data.cards.map((card, i) => {
              const id = `${card.tipo}-${card.numero}-${i}`;
              return (
                <Tabs.Content key={id} value={id} className="pp-tabpanel">
                  <header className="pp-panel-head">
                    <div className="pp-panel-meta">
                      <span className={`pp-badge pp-badge-${card.nivel}`}>{NIVEL_LABEL[card.nivel]}</span>
                      <span className="pp-panel-tipo">{card.tipo} {card.numero}</span>
                      <span className="pp-panel-org">{card.organismo}</span>
                    </div>
                    {card.nivel !== "ninguno" && (
                      <div className="pp-panel-score">
                        <span className="pp-score-num">{card.score}</span>
                        <span className="pp-score-of">/100</span>
                      </div>
                    )}
                  </header>
                  <p className="pp-panel-sumario">{card.sumario}</p>

                  <div className="pp-panel-body">
                    {card.matches.length === 0 ? (
                      <p className="pp-empty">Sin coincidencias en el corpus LyP.</p>
                    ) : (
                      <div className="pp-matches">
                        {card.matches.map((m, j) => (
                          <article key={j} className="pp-match">
                            <header className="pp-match-head">
                              <h4>{m.ficha_titulo}</h4>
                              {m.ficha_fecha && <span className="pp-match-date">{m.ficha_fecha}</span>}
                            </header>
                            <p className="pp-razon">{m.razon}</p>
                            {(m.coincidencias.length > 0 || m.diferencias.length > 0) && (
                              <div className="pp-match-grid">
                                {m.coincidencias.length > 0 && (
                                  <div className="pp-list pp-list-coin">
                                    <h5>Coincidencias</h5>
                                    <ul>{m.coincidencias.map((c, k) => <li key={k}>{c}</li>)}</ul>
                                  </div>
                                )}
                                {m.diferencias.length > 0 && (
                                  <div className="pp-list pp-list-dif">
                                    <h5>Diferencias</h5>
                                    <ul>{m.diferencias.map((c, k) => <li key={k}>{c}</li>)}</ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                    <a href={card.url} target="_blank" rel="noopener noreferrer" className="pp-source">
                      Ver en Boletín Oficial →
                    </a>
                  </div>
                </Tabs.Content>
              );
            })}
          </Tabs.Root>
        ) : (
          <div className="output-placeholder">
            <span>Las normas del día aparecen acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
