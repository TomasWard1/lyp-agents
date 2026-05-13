"use client";

import { StatusReel } from "./StatusReel";

import { useEffect, useState } from "react";

type Target = { nombre: string; tipo: string; rol: string; ubicacion: string };

type Senal = { fuente: string; url: string; snippet: string; dim: string; weight: number };

type Breakdown = Record<string, { points: number; of: number; evidencias: string[] }>;

type Bandera = { color: "amarilla" | "roja"; texto: string };

type Approach = { estrategia: string; razon: string; primer_paso: string };

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "stage"; name: "senales"; payload: { senales: Senal[]; fuentes_consultadas: string[]; fuentes_no_aportaron: string[] } }
  | { type: "stage"; name: "score"; payload: { score: number; breakdown: Breakdown } }
  | { type: "stage"; name: "approach"; payload: { banderas: Bandera[]; approach: Approach } }
  | { type: "done" }
  | { type: "error"; message: string };

const DIM_LABEL: Record<string, string> = {
  ideologia: "Ideología",
  capacidad: "Capacidad",
  precedente: "Precedente",
  red: "Red",
  acceso: "Acceso",
};

const ESTRATEGIA_LABEL: Record<string, string> = {
  intro_calida: "Intro cálida",
  cold_email: "Cold email",
  evento: "Invitar a evento",
  nutrir_largo_plazo: "Nutrir largo plazo",
};

export function DesarrolloInstitucionalSlide() {
  const [target, setTarget] = useState<Target | null>(null);
  const [fuentesPre, setFuentesPre] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [senales, setSenales] = useState<{ senales: Senal[]; fuentes_consultadas: string[]; fuentes_no_aportaron: string[] } | null>(null);
  const [scoreData, setScoreData] = useState<{ score: number; breakdown: Breakdown } | null>(null);
  const [approachData, setApproachData] = useState<{ banderas: Bandera[]; approach: Approach } | null>(null);
  const [crmStatus, setCrmStatus] = useState<"idle" | "loading" | "success">("idle");

  useEffect(() => {
    fetch("/api/agents/desarrollo-institucional/run")
      .then((r) => r.json())
      .then((d) => {
        setTarget(d.target ?? null);
        setFuentesPre(d.fuentes_consultadas ?? []);
      })
      .catch(() => {});
  }, []);

  async function run() {
    setRunning(true);
    setStatus([]);
    setSenales(null);
    setScoreData(null);
    setApproachData(null);
    setCrmStatus("idle");

    const res = await fetch("/api/agents/desarrollo-institucional/run", { method: "POST" });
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
            if (evt.name === "senales") setSenales(evt.payload);
            else if (evt.name === "score") setScoreData(evt.payload);
            else if (evt.name === "approach") setApproachData(evt.payload);
          } else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch { /* ignore */ }
      }
    }
    setRunning(false);
  }

  async function cargarCrm() {
    if (crmStatus !== "idle") return;
    setCrmStatus("loading");
    await new Promise((r) => setTimeout(r, 1800));
    setCrmStatus("success");
  }

  const hasOutput = !!(senales || scoreData || approachData);
  const scoreColor = scoreData
    ? scoreData.score >= 75 ? "high" : scoreData.score >= 60 ? "med" : "low"
    : "low";

  return (
    <section id="desarrollo-institucional" className="slide di-slide split">
      <div className="split-left">
        <p className="kicker">Desarrollo Institucional</p>
        <h1 className="hero">
          De un nombre a una <em>ficha lista para CRM</em>.
        </h1>
        <div className="data-chips">
          <span className="data-chip">Atlas Network</span>
          <span className="data-chip">Templeton</span>
          <span className="data-chip">Forbes Argentina</span>
          <span className="data-chip">La Nación</span>
          <span className="data-chip">Infobae</span>
          <span className="data-chip">El Cronista</span>
          <span className="data-chip">LinkedIn</span>
          <span className="data-chip">X / Twitter</span>
        </div>

        <div className="di-target-card">
          <div className="di-target-meta">
            <div className="di-target-name">{target?.nombre || "—"}</div>
            <div className="di-target-rol">{target?.rol || ""}</div>
            <div className="di-target-loc">{target?.ubicacion || ""}</div>
          </div>
          <div className="di-trusted">
            <label>Fuentes a consultar</label>
            <div className="di-trusted-pills">
              {fuentesPre.map((f, i) => (
                <span key={i} className="di-pill">{f}</span>
              ))}
            </div>
          </div>
          <button className="run" onClick={run} disabled={running}>
            {running ? "Investigando…" : "Investigar"}
          </button>
        </div>

        <StatusReel messages={status} />
      </div>

      <div className="split-right di-right">
        {hasOutput ? (
          <div className="di-output">
            {scoreData && (
              <article className="di-stage di-score-stage">
                <header>
                  <span className="adm-tag classified">Score</span>
                  <h3>Match con LyP</h3>
                </header>
                <div className="di-score-row">
                  <div className={`di-score-num di-score-${scoreColor}`}>
                    <span className="di-score-value">{scoreData.score}</span>
                    <span className="di-score-of">/100</span>
                  </div>
                  <div className="di-score-bars">
                    {Object.entries(scoreData.breakdown).map(([dim, b]) => (
                      <div key={dim} className="di-dim">
                        <div className="di-dim-row">
                          <span className="di-dim-label">{DIM_LABEL[dim] ?? dim}</span>
                          <span className="di-dim-pts">{b.points}/{b.of}</span>
                        </div>
                        <div className="di-dim-bar">
                          <span style={{ width: `${(b.points / b.of) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            )}

            {senales && (
              <article className="di-stage">
                <header>
                  <span className="adm-tag extracted">Señales</span>
                  <h3>{senales.senales.length} hits en {senales.fuentes_consultadas.length} fuentes</h3>
                </header>
                <ul className="di-senales">
                  {senales.senales.map((s, i) => (
                    <li key={i}>
                      <div className="di-senal-meta">
                        <span className={`di-dim-tag di-dim-tag-${s.dim}`}>{DIM_LABEL[s.dim] ?? s.dim}</span>
                        <a href={s.url} target="_blank" rel="noopener noreferrer">{s.fuente}</a>
                      </div>
                      <p className="di-senal-text">{s.snippet}</p>
                    </li>
                  ))}
                </ul>
                {senales.fuentes_no_aportaron.length > 0 && (
                  <div className="di-no-aporto">
                    <strong>Sin hits:</strong> {senales.fuentes_no_aportaron.join(" · ")}
                  </div>
                )}
              </article>
            )}

            {approachData && (
              <article className="di-stage">
                <header>
                  <span className="adm-tag decision auto">Approach</span>
                  <h3>{ESTRATEGIA_LABEL[approachData.approach.estrategia] ?? approachData.approach.estrategia}</h3>
                </header>
                {approachData.banderas.length > 0 && (
                  <div className="di-banderas">
                    {approachData.banderas.map((b, i) => (
                      <div key={i} className={`di-bandera di-bandera-${b.color}`}>
                        <span className="di-bandera-dot" /> {b.texto}
                      </div>
                    ))}
                  </div>
                )}
                <p className="di-approach-razon">{approachData.approach.razon}</p>
                <div className="di-primer-paso">
                  <label>Primer paso sugerido</label>
                  <p>{approachData.approach.primer_paso}</p>
                </div>
                <button
                  className={`run adm-asentar adm-asentar-${crmStatus}`}
                  onClick={cargarCrm}
                  disabled={crmStatus !== "idle"}
                >
                  {crmStatus === "idle" && "Cargar a Salesforce"}
                  {crmStatus === "loading" && (<><span className="adm-spinner" /> Cargando…</>)}
                  {crmStatus === "success" && (<>✓ Cargado a Salesforce</>)}
                </button>
              </article>
            )}
          </div>
        ) : (
          <div className="output-placeholder">
            <span>La ficha del prospect aparece acá.</span>
          </div>
        )}
      </div>
    </section>
  );
}
