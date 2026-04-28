/**
 * POST /api/agents/administracion/run
 *
 * Replays a pre-extracted invoice over ~10s. The agent shape: it "looks at"
 * the PDF, extracts fields, classifies the gasto, matches a provider, and
 * decides whether to post to Contabilium automatically or flag for review.
 *
 * Refresh by editing agents/administracion/cached_demo.json directly. The
 * source PDF is at public/factura-demo.pdf (regenerate via
 * `.venv/bin/python -m agents.administracion.tools.generate_demo_factura`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CACHE_PATH = join(process.cwd(), "agents/administracion/cached_demo.json");
const REPLAY_TOTAL_MS = 10_000;

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (!existsSync(CACHE_PATH)) {
        send({ type: "error", message: "Cache vacío para Administración." });
        send({ type: "done" });
        controller.close();
        return;
      }

      const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));

      const beats: Array<() => void> = [
        () => send({ type: "status", message: "Leyendo PDF de la factura…" }),
        () => send({ type: "status", message: "Extrayendo CAE, CUIT y totales…" }),
        () => send({ type: "stage", name: "comprobante", payload: { comprobante: cached.comprobante, emisor: cached.emisor, receptor: cached.receptor, totales: cached.totales, items: cached.items, confianza: cached.confianza } }),
        () => send({ type: "status", message: "Clasificando categoría de gasto…" }),
        () => send({ type: "status", message: "Buscando proveedor en Contabilium…" }),
        () => send({ type: "stage", name: "clasificacion", payload: cached.clasificacion }),
        () => send({ type: "status", message: "Evaluando confianza y decidiendo…" }),
        () => send({ type: "stage", name: "decision", payload: cached.decision }),
        () => send({ type: "status", message: "Listo." }),
      ];

      const interval = REPLAY_TOTAL_MS / Math.max(1, beats.length - 1);
      for (let i = 0; i < beats.length; i++) {
        beats[i]();
        if (i < beats.length - 1) await new Promise((r) => setTimeout(r, interval));
      }
      send({ type: "done" });
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
