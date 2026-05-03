"use client";

import { useEffect, useState } from "react";

type Mention = {
  id: string;
  fecha: string;
  hora: string;
  medio: string;
  url: string;
  titular: string;
  vocero: string | null;
  tema: string;
  snippet: string;
  tono: "alineado" | "neutral" | "critico" | "ataque_adversario";
  tono_razon: string;
  alcance_estimado: number;
};

type Agg = {
  total: number;
  por_tono: Record<string, number>;
  por_vocero: Record<string, number>;
  por_medio: Record<string, number>;
  alcance_total_estimado: number;
};

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "stage"; name: "kpis"; payload: { fecha: string; agregaciones: Agg; duplicados_descartados: number } }
  | { type: "stage"; name: "feed"; payload: { mentions: Mention[] } }
  | { type: "done" }
  | { type: "error"; message: string };

const TONO_LABEL: Record<Mention["tono"], string> = {
  alineado: "Alineado",
  neutral: "Neutral",
  critico: "Crítico",
  ataque_adversario: "Ataque",
};

function fmtMillions(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

export function ComunicacionSlide() {
  const [fecha, setFecha] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [kpis, setKpis] = useState<{ fecha: string; agregaciones: Agg; duplicados_descartados: number } | null>(null);
  const [mentions, setMentions] = useState<Mention[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/agents/comunicacion/run")
      .then((r) => r.json())
      .then((d) => setFecha(d.fecha ?? ""))
      .catch(() => {});
  }, []);

  async function run() {
    setRunning(true);
    setStatus([]);
    setKpis(null);
    setMentions(null);
    setOpenId(null);

    const res = await fetch("/api/agents/comunicacion/run", { method: "POST" });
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
          else if (evt.type === "stage") {
            if (evt.name === "kpis") setKpis(evt.payload);
            else if (evt.name === "feed") setMentions(evt.payload.mentions);
          } else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch { /* ignore */ }
      }
    }
    setRunning(false);
  }

  const hasOutput = !!(kpis || mentions);

  return (
    <section className="slide com-slide split">
      <div className="split-left">
        <h1 className="hero">
          De menciones sueltas a un <em>panorama</em>.
        </h1>
        <div className="data-chips">
          <span className="data-chips-label">Medios escaneados</span>
          <span className="data-chip">La Nación</span>
          <span className="data-chip">Clarín</span>
          <span className="data-chip">Infobae</span>
          <span className="data-chip">Ámbito</span>
          <span className="data-chip">El Cronista</span>
          <span className="data-chip">Perfil</span>
          <span className="data-chip">Página/12</span>
          <span className="data-chip">La Política Online</span>
        </div>

        <div className="com-input-card">
          <div className="com-day">
            <label>Ventana</label>
            <div className="com-day-value">Últimos 15 días — al {fecha || "—"}</div>
          </div>
          <button className="run" onClick={run} disabled={running}>
            {running ? "Procesando…" : "Procesar"}
          </button>
        </div>

        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
      </div>

      <div className="split-right com-right">
        {hasOutput ? (
          <div className="com-output">
            {kpis && (
              <article className="com-stage com-kpis-stage">
                <header>
                  <span className="adm-tag classified">Panorama</span>
                  <h3>{kpis.agregaciones.total} menciones · alcance {fmtMillions(kpis.agregaciones.alcance_total_estimado)}</h3>
                </header>
                <div className="com-tono-bar">
                  {(["alineado", "neutral", "critico", "ataque_adversario"] as const).map((t) => {
                    const n = kpis.agregaciones.por_tono[t] ?? 0;
                    if (n === 0) return null;
                    const pct = (n / kpis.agregaciones.total) * 100;
                    return (
                      <div key={t} className={`com-tono-seg com-tono-${t}`} style={{ flexGrow: pct }}>
                        <span className="com-tono-n">{n}</span>
                        <span className="com-tono-lbl">{TONO_LABEL[t]}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="com-kpi-grid">
                  <div className="com-kpi-block">
                    <h4>Por vocero</h4>
                    <ul>
                      {Object.entries(kpis.agregaciones.por_vocero).map(([v, n]) => (
                        <li key={v}><span>{v}</span><strong>{n}</strong></li>
                      ))}
                    </ul>
                  </div>
                  <div className="com-kpi-block">
                    <h4>Por medio</h4>
                    <ul>
                      {Object.entries(kpis.agregaciones.por_medio).map(([m, n]) => (
                        <li key={m}><span>{m}</span><strong>{n}</strong></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            )}

            {mentions && (
              <article className="com-stage">
                <header>
                  <span className="adm-tag extracted">Feed</span>
                  <h3>Menciones de la quincena</h3>
                </header>
                <ul className="com-feed">
                  {mentions.map((m) => (
                    <li key={m.id} className={`com-mention com-mention-${m.tono} ${openId === m.id ? "open" : ""}`}>
                      <header
                        onClick={() => setOpenId(openId === m.id ? null : m.id)}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="com-mention-meta">
                          <span className={`com-tono-tag com-tono-${m.tono}`}>{TONO_LABEL[m.tono]}</span>
                          <span className="com-medio">{m.medio}</span>
                          <span className="com-hora">{m.hora}</span>
                          {m.vocero && <span className="com-vocero">· {m.vocero}</span>}
                        </div>
                        <div className="com-titular">{m.titular}</div>
                      </header>
                      {openId === m.id && (
                        <div className="com-mention-body">
                          <p className="com-snippet">{m.snippet}</p>
                          <div className="com-mention-foot">
                            <span><strong>Tema:</strong> {m.tema}</span>
                            <span><strong>Alcance est.:</strong> {fmtMillions(m.alcance_estimado)}</span>
                          </div>
                          <p className="com-tono-razon"><strong>Por qué {TONO_LABEL[m.tono].toLowerCase()}:</strong> {m.tono_razon}</p>
                          <a href={m.url} target="_blank" rel="noopener noreferrer" className="com-link">Ver nota →</a>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            )}
          </div>
        ) : (
          <div className="output-placeholder">
            <span>El panorama del día aparece acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
