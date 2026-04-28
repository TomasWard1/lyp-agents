/**
 * POST /api/agents/comunicacion/run
 *
 * Replays the day's mentions dashboard from cached_demo.json over ~12s.
 * Stages: status only at first (medios scanned counter), then KPIs, then
 * full feed.
 *
 * Refresh by editing agents/comunicacion/cached_demo.json directly.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CACHE_PATH = join(process.cwd(), "agents/comunicacion/cached_demo.json");
const REPLAY_TOTAL_MS = 12_000;

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function GET() {
  if (!existsSync(CACHE_PATH)) {
    return NextResponse.json({ error: "cache vacío" }, { status: 500 });
  }
  const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));
  return NextResponse.json({ fecha: cached.fecha });
}

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (!existsSync(CACHE_PATH)) {
        send({ type: "error", message: "Cache vacío para Comunicación." });
        send({ type: "done" });
        controller.close();
        return;
      }

      const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));

      const beats: Array<() => void> = [
        () => send({ type: "status", message: "Escaneando 8 medios web…" }),
        () => send({ type: "status", message: "Buscando \"Libertad y Progreso\" + 4 voceros…" }),
        () => send({ type: "status", message: "Extrayendo titulares y bajadas…" }),
        () => send({ type: "status", message: "Clasificando tono y tema…" }),
        () => send({ type: "stage", name: "kpis", payload: { fecha: cached.fecha, agregaciones: cached.agregaciones, duplicados_descartados: cached.duplicados_descartados } }),
        () => send({ type: "status", message: "Deduplicando y armando feed…" }),
        () => send({ type: "stage", name: "feed", payload: { mentions: cached.mentions } }),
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
