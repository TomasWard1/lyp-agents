"use client";

import { useEffect, useState } from "react";

type Source = { titulo: string; url: string; fuente: string; snippet: string };

type Investigacion = {
  datos: { label: string; valor: string; fuente: string; comparativo: string }[];
  voces: { actor: string; postura: string; fuente: string }[];
  consenso: string[];
  disenso: string[];
};

type LypLayer = {
  fichas: {
    id: string;
    titulo: string;
    fecha?: string;
    propuesta_relacionada: string;
    conexion: string;
    argumento_aplicable: string;
  }[];
};

type Memo = {
  titulo: string;
  tldr: string;
  diagnostico: string;
  propuesta_lyp: string;
  argumentos: string[];
  fuentes_citadas: string[];
};

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "stage"; name: "investigacion"; payload: Investigacion }
  | { type: "stage"; name: "lyp_layer"; payload: LypLayer }
  | { type: "stage"; name: "memo_borrador"; payload: Memo }
  | { type: "done" }
  | { type: "error"; message: string };

export function DesarrolloHumanoSlide() {
  const [tema, setTema] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [showSources, setShowSources] = useState(false);
  const [pasted, setPasted] = useState("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [investigacion, setInvestigacion] = useState<Investigacion | null>(null);
  const [lypLayer, setLypLayer] = useState<LypLayer | null>(null);
  const [memo, setMemo] = useState<Memo | null>(null);

  useEffect(() => {
    fetch("/api/agents/desarrollo-humano/run")
      .then((r) => r.json())
      .then((d) => {
        setTema(d.tema ?? "");
        setSources(d.sources_sugeridas ?? []);
      })
      .catch(() => {});
  }, []);

  function sugerirFuentes() {
    setShowSources(true);
  }

  function copiarYPegar() {
    const text = sources
      .map((s) => `${s.titulo}\n${s.url}\n${s.fuente}\n${s.snippet}`)
      .join("\n\n");
    setPasted(text);
  }

  async function analizar() {
    setRunning(true);
    setStatus([]);
    setInvestigacion(null);
    setLypLayer(null);
    setMemo(null);

    const res = await fetch("/api/agents/desarrollo-humano/run", { method: "POST" });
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
            if (evt.name === "investigacion") setInvestigacion(evt.payload);
            else if (evt.name === "lyp_layer") setLypLayer(evt.payload);
            else if (evt.name === "memo_borrador") setMemo(evt.payload);
          } else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch {
          /* ignore */
        }
      }
    }
    setRunning(false);
  }

  const hasOutput = investigacion || lypLayer || memo;

  return (
    <section className="slide dh-slide split">
      <div className="split-left">
        <h1 className="hero">
          De fuentes sueltas a un <em>policy memo</em>.
        </h1>
        <div className="data-chips">
          <span className="data-chips-label">Fuentes</span>
          <span className="data-chip">Perplexity (URLs pegadas)</span>
          <span className="data-chip">Aprender 2024</span>
          <span className="data-chip">Argentinos por la Educación</span>
          <span className="data-chip">Cippec</span>
          <span className="data-chip">Corpus LyP</span>
        </div>

        <div className="dh-funnel">
          <div className="dh-step">
            <div className="dh-step-num">1</div>
            <div className="dh-step-body">
              <label className="dh-label">Tema a investigar</label>
              <div className="dh-tema">{tema || "—"}</div>
              {!showSources && (
                <button className="run secondary small" onClick={sugerirFuentes} disabled={!tema}>
                  Buscar fuentes (Perplexity)
                </button>
              )}
            </div>
          </div>

          {showSources && (
            <div className="dh-step">
              <div className="dh-step-num">2</div>
              <div className="dh-step-body">
                <label className="dh-label">Fuentes sugeridas</label>
                <ul className="dh-sources">
                  {sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.titulo}
                      </a>
                      <span className="dh-source-meta">{s.fuente}</span>
                    </li>
                  ))}
                </ul>
                <button
                  className="run secondary small"
                  onClick={copiarYPegar}
                  disabled={!!pasted}
                >
                  {pasted ? "Pegadas ✓" : "Copiar y pegar abajo"}
                </button>
              </div>
            </div>
          )}

          {showSources && (
            <div className="dh-step">
              <div className="dh-step-num">3</div>
              <div className="dh-step-body">
                <label className="dh-label">Pegá las fuentes acá</label>
                <textarea
                  className="dh-textarea"
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder="Título, URL, fuente, snippet…"
                  rows={5}
                />
                <button
                  className="run"
                  onClick={analizar}
                  disabled={!pasted || running}
                >
                  {running ? "Trabajando…" : "Analizar"}
                </button>
              </div>
            </div>
          )}
        </div>

        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
      </div>

      <div className="split-right dh-right">
        {hasOutput ? (
          <div className="dh-output">
            {investigacion && (
              <article className="dh-stage">
                <header>
                  <span className="dh-stage-tag neutral">Síntesis neutral</span>
                  <h3>Datos, voces, dónde hay acuerdo y dónde no</h3>
                </header>
                <div className="dh-data-grid">
                  {investigacion.datos.map((d, i) => (
                    <div key={i} className="dh-data">
                      <div className="dh-data-value">{d.valor}</div>
                      <div className="dh-data-label">{d.label}</div>
                      <div className="dh-data-fuente">{d.fuente} · {d.comparativo}</div>
                    </div>
                  ))}
                </div>
                <div className="dh-voces">
                  <h4>Voces</h4>
                  {investigacion.voces.map((v, i) => (
                    <div key={i} className="dh-voz">
                      <strong>{v.actor}:</strong> <span>{v.postura}</span>
                    </div>
                  ))}
                </div>
                <div className="dh-cd">
                  <div>
                    <h4>Consenso</h4>
                    <ul>{investigacion.consenso.map((c, i) => <li key={i}>{c}</li>)}</ul>
                  </div>
                  <div>
                    <h4>Disenso</h4>
                    <ul>{investigacion.disenso.map((c, i) => <li key={i}>{c}</li>)}</ul>
                  </div>
                </div>
              </article>
            )}

            {lypLayer && (
              <article className="dh-stage">
                <header>
                  <span className="dh-stage-tag lyp">Lente LyP</span>
                  <h3>Qué dice el corpus de la fundación sobre esto</h3>
                </header>
                {lypLayer.fichas.map((f, i) => (
                  <div key={i} className="dh-ficha">
                    <h4>{f.titulo} {f.fecha && <em>· {f.fecha}</em>}</h4>
                    <div className="dh-ficha-prop">
                      <strong>Propuesta:</strong> {f.propuesta_relacionada}
                    </div>
                    <div className="dh-ficha-text">
                      <strong>Conexión:</strong> {f.conexion}
                    </div>
                    <div className="dh-ficha-text">
                      <strong>Argumento aplicable:</strong> {f.argumento_aplicable}
                    </div>
                  </div>
                ))}
              </article>
            )}

            {memo && (
              <article className="dh-stage dh-memo">
                <header>
                  <span className="dh-stage-tag memo">Borrador de policy memo</span>
                  <h3>{memo.titulo}</h3>
                </header>
                <div className="dh-memo-tldr">{memo.tldr}</div>
                <h4>Diagnóstico</h4>
                <p>{memo.diagnostico}</p>
                <h4>Propuesta LyP</h4>
                <p>{memo.propuesta_lyp}</p>
                <h4>Argumentos</h4>
                <ul>{memo.argumentos.map((a, i) => <li key={i}>{a}</li>)}</ul>
                <h4>Fuentes citadas</h4>
                <ul className="dh-fuentes">
                  {memo.fuentes_citadas.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              </article>
            )}
          </div>
        ) : (
          <div className="output-placeholder">
            <span>El dossier aparece acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
