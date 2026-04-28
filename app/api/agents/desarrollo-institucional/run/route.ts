/**
 * POST /api/agents/desarrollo-institucional/run
 *
 * Replays a pre-computed donor research dossier from cached_demo.json over
 * ~12s. Stages mirror the agent's actual workflow: load trusted sources,
 * pull signals, score, decide approach.
 *
 * Refresh by editing agents/desarrollo_institucional/cached_demo.json.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CACHE_PATH = join(
  process.cwd(),
  "agents/desarrollo_institucional/cached_demo.json",
);
const REPLAY_TOTAL_MS = 12_000;

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function GET() {
  // Returns target + trusted-sources list so the slide can render the
  // pre-search context (which sources will be consulted).
  if (!existsSync(CACHE_PATH)) {
    return NextResponse.json({ error: "cache vacío" }, { status: 500 });
  }
  const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));
  return NextResponse.json({
    target: cached.target,
    fuentes_consultadas: cached.fuentes_consultadas,
  });
}

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (!existsSync(CACHE_PATH)) {
        send({ type: "error", message: "Cache vacío para Desarrollo Institucional." });
        send({ type: "done" });
        controller.close();
        return;
      }

      const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));

      const beats: Array<() => void> = [
        () => send({ type: "status", message: "Cargando fuentes de confianza…" }),
        () => send({ type: "status", message: `Buscando "${cached.target.nombre}" en Forbes y La Nación…` }),
        () => send({ type: "status", message: "Recopilando señales de ideología y capacidad…" }),
        () => send({ type: "stage", name: "senales", payload: { senales: cached.senales, fuentes_consultadas: cached.fuentes_consultadas, fuentes_no_aportaron: cached.fuentes_no_aportaron } }),
        () => send({ type: "status", message: "Calculando score por dimensión…" }),
        () => send({ type: "stage", name: "score", payload: { score: cached.score, breakdown: cached.score_breakdown } }),
        () => send({ type: "status", message: "Detectando banderas y diseñando approach…" }),
        () => send({ type: "stage", name: "approach", payload: { banderas: cached.banderas, approach: cached.approach } }),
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
