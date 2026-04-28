"use client";

import { useState } from "react";

type Comprobante = {
  comprobante: { tipo: string; punto_venta: string; numero: string; fecha: string; cae: string; cae_vencimiento: string };
  emisor: { razon_social: string; cuit: string; domicilio: string; condicion_iva: string };
  receptor: { razon_social: string; cuit: string; condicion_iva: string };
  totales: { subtotal: number; iva_21: number; total: number; moneda: string };
  items: { cantidad: number; descripcion: string; precio_unitario: number; subtotal: number }[];
  confianza: Record<string, number>;
};

type Clasificacion = {
  categoria_gasto: string;
  centro_costo: string;
  proveedor_match: { encontrado: boolean; id_contabilium: string; nombre: string; ultima_factura: string };
  razon: string;
};

type Decision = { accion: string; razon: string; requiere_revision: boolean };

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "stage"; name: "comprobante"; payload: Comprobante }
  | { type: "stage"; name: "clasificacion"; payload: Clasificacion }
  | { type: "stage"; name: "decision"; payload: Decision }
  | { type: "done" }
  | { type: "error"; message: string };

const fmtAR = (n: number) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ConfBar({ value }: { value: number }) {
  const cls = value >= 95 ? "high" : value >= 85 ? "med" : "low";
  return (
    <span className={`adm-conf adm-conf-${cls}`}>
      <span className="adm-conf-bar"><span style={{ width: `${value}%` }} /></span>
      <span className="adm-conf-num">{value}%</span>
    </span>
  );
}

export function AdministracionSlide() {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string[]>([]);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [clasificacion, setClasificacion] = useState<Clasificacion | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [loadStatus, setLoadStatus] = useState<"idle" | "loading" | "success">("idle");

  async function asentar() {
    if (loadStatus !== "idle") return;
    setLoadStatus("loading");
    // Mocked Contabilium upload — pure UX theater so the audience sees the
    // round-trip happen on stage.
    await new Promise((r) => setTimeout(r, 1800));
    setLoadStatus("success");
  }

  async function run() {
    setRunning(true);
    setStatus([]);
    setComprobante(null);
    setClasificacion(null);
    setDecision(null);
    setLoadStatus("idle");

    const res = await fetch("/api/agents/administracion/run", { method: "POST" });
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
            if (evt.name === "comprobante") setComprobante(evt.payload);
            else if (evt.name === "clasificacion") setClasificacion(evt.payload);
            else if (evt.name === "decision") setDecision(evt.payload);
          } else if (evt.type === "error") setStatus((s) => [...s, `✗ ${evt.message}`]);
        } catch { /* ignore */ }
      }
    }
    setRunning(false);
  }

  const hasOutput = !!(comprobante || clasificacion || decision);

  return (
    <section className="slide adm-slide split">
      <div className="split-left">
        <p className="kicker">Agente 4 — Administración</p>
        <h1 className="hero">
          De la factura en PDF a la <em>carga lista</em>.
        </h1>
        <p className="lead">
          El asistente lee la factura, extrae los datos, los clasifica con la categoría de
          gasto y el centro de costo correctos, busca al proveedor en Contabilium, y deja la
          carga lista para revisar o asentarla directo si la confianza es alta.
        </p>

        <div className="adm-input-card">
          <div className="adm-file">
            <div className="adm-file-icon">PDF</div>
            <div className="adm-file-meta">
              <div className="adm-file-name">factura-imprenta-nueva-04-2026.pdf</div>
              <div className="adm-file-size">3 KB · Factura A · 1 página</div>
            </div>
            <button className="run secondary small" onClick={() => setPdfOpen(true)}>
              Ver factura
            </button>
          </div>
          <button className="run" onClick={run} disabled={running}>
            {running ? "Procesando…" : "Procesar"}
          </button>
        </div>

        {status.length > 0 && <div className="status">{status.join("\n")}</div>}
      </div>

      <div className="split-right adm-right">
        {hasOutput ? (
          <div className="adm-output">
            {comprobante && (
              <article className="adm-stage">
                <header>
                  <span className="adm-tag extracted">Datos extraídos</span>
                  <h3>{comprobante.comprobante.tipo} {comprobante.comprobante.punto_venta}-{comprobante.comprobante.numero}</h3>
                </header>
                <div className="adm-grid">
                  <div className="adm-field">
                    <label>Fecha</label>
                    <div className="adm-val">{comprobante.comprobante.fecha}</div>
                    <ConfBar value={comprobante.confianza.fecha} />
                  </div>
                  <div className="adm-field">
                    <label>CAE</label>
                    <div className="adm-val mono">{comprobante.comprobante.cae}</div>
                    <ConfBar value={comprobante.confianza.cae} />
                  </div>
                  <div className="adm-field">
                    <label>Emisor</label>
                    <div className="adm-val">{comprobante.emisor.razon_social}</div>
                    <div className="adm-sub">CUIT {comprobante.emisor.cuit}</div>
                    <ConfBar value={comprobante.confianza.emisor_cuit} />
                  </div>
                  <div className="adm-field">
                    <label>Receptor</label>
                    <div className="adm-val">{comprobante.receptor.razon_social}</div>
                    <div className="adm-sub">{comprobante.receptor.condicion_iva}</div>
                  </div>
                </div>
                <table className="adm-items">
                  <thead>
                    <tr><th>Cant.</th><th>Descripción</th><th>P. Unit.</th><th>Subtotal</th></tr>
                  </thead>
                  <tbody>
                    {comprobante.items.map((it, i) => (
                      <tr key={i}>
                        <td>{it.cantidad}</td>
                        <td>{it.descripcion}</td>
                        <td className="num">${fmtAR(it.precio_unitario)}</td>
                        <td className="num">${fmtAR(it.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="adm-totales">
                  <div><span>Subtotal</span><strong>${fmtAR(comprobante.totales.subtotal)}</strong></div>
                  <div><span>IVA 21%</span><strong>${fmtAR(comprobante.totales.iva_21)}</strong></div>
                  <div className="adm-tot-final"><span>Total</span><strong>${fmtAR(comprobante.totales.total)}</strong></div>
                  <ConfBar value={comprobante.confianza.totales} />
                </div>
              </article>
            )}

            {clasificacion && (
              <article className="adm-stage">
                <header>
                  <span className="adm-tag classified">Clasificación</span>
                  <h3>Listo para Contabilium</h3>
                </header>
                <div className="adm-class-grid">
                  <div className="adm-class">
                    <label>Categoría de gasto</label>
                    <div className="adm-val">{clasificacion.categoria_gasto}</div>
                  </div>
                  <div className="adm-class">
                    <label>Centro de costo</label>
                    <div className="adm-val">{clasificacion.centro_costo}</div>
                  </div>
                  <div className="adm-class adm-class-prov">
                    <label>Proveedor</label>
                    {clasificacion.proveedor_match.encontrado ? (
                      <div>
                        <div className="adm-val">
                          ✓ {clasificacion.proveedor_match.nombre}
                          <span className="adm-prov-id">{clasificacion.proveedor_match.id_contabilium}</span>
                        </div>
                        <div className="adm-sub">Última factura: {clasificacion.proveedor_match.ultima_factura}</div>
                      </div>
                    ) : (
                      <div className="adm-val">Nuevo proveedor — alta sugerida</div>
                    )}
                  </div>
                </div>
              </article>
            )}

            {decision && comprobante && (
              <article className={`adm-stage adm-decision adm-decision-${decision.accion}`}>
                <header>
                  <span className={`adm-tag decision ${decision.requiere_revision ? "review" : "auto"}`}>
                    {decision.requiere_revision ? "Revisar" : "Carga automática"}
                  </span>
                  <h3>{decision.requiere_revision ? "Confianza media — revisar" : "Confianza alta — listo"}</h3>
                </header>
                <div className="adm-conf-grid">
                  {Object.entries(comprobante.confianza).map(([k, v]) => (
                    <div key={k} className="adm-conf-item">
                      <label>{k.replace(/_/g, " ")}</label>
                      <ConfBar value={v} />
                    </div>
                  ))}
                </div>
                <button
                  className={`run adm-asentar adm-asentar-${loadStatus}`}
                  onClick={asentar}
                  disabled={loadStatus !== "idle"}
                >
                  {loadStatus === "idle" && (decision.requiere_revision ? "Revisar y aprobar" : "Asentar en Contabilium")}
                  {loadStatus === "loading" && (<><span className="adm-spinner" /> Cargando…</>)}
                  {loadStatus === "success" && (<>✓ Asentado en Contabilium</>)}
                </button>
              </article>
            )}
          </div>
        ) : (
          <div className="output-placeholder">
            <span>El detalle de la factura aparece acá.</span>
          </div>
        )}
      </div>

      {pdfOpen && (
        <div className="adm-modal" onClick={() => setPdfOpen(false)}>
          <div className="adm-modal-inner" onClick={(e) => e.stopPropagation()}>
            <button className="adm-modal-close" onClick={() => setPdfOpen(false)} aria-label="Cerrar">×</button>
            <iframe src="/factura-demo.pdf" title="Factura demo" />
          </div>
        </div>
      )}
    </section>
  );
}
