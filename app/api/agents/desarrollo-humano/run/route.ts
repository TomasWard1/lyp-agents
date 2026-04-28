/**
 * POST /api/agents/desarrollo-humano/run
 *
 * Replays a pre-computed research dossier from cached_demo.json. The funnel
 * has 3 stages — síntesis neutral, conexión con LyP, borrador de memo — and
 * we emit each one progressively over ~12s so the audience can watch each
 * block fill in.
 *
 * Refresh the cache by editing agents/desarrollo_humano/cached_demo.json
 * directly (no live pipeline yet — Sherlock is curated for the workshop demo).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CACHE_PATH = join(process.cwd(), "agents/desarrollo_humano/cached_demo.json");
const REPLAY_TOTAL_MS = 12_000;

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function GET() {
  // Returns just the topic + suggested sources so the slide can render the
  // "Perplexity-style" suggestions without bundling the full dossier.
  if (!existsSync(CACHE_PATH)) {
    return NextResponse.json({ error: "cache vacío" }, { status: 500 });
  }
  const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));
  return NextResponse.json({
    tema: cached.tema,
    sources_sugeridas: cached.sources_sugeridas,
  });
}

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (!existsSync(CACHE_PATH)) {
        send({ type: "error", message: "Cache vacío para Desarrollo Humano." });
        send({ type: "done" });
        controller.close();
        return;
      }

      const cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));

      // Steps interleave status messages with stage payloads so the right
      // panel fills in as the user reads the status. Stages are emitted as
      // separate events so the slide can render them in distinct sections.
      const beats: Array<() => void> = [
        () => send({ type: "status", message: "Leyendo las fuentes que pegaste…" }),
        () => send({ type: "status", message: "Extrayendo datos duros…" }),
        () => send({ type: "status", message: "Identificando voces y posiciones…" }),
        () => send({ type: "stage", name: "investigacion", payload: cached.investigacion }),
        () => send({ type: "status", message: "Cruzando con el corpus LyP…" }),
        () => send({ type: "stage", name: "lyp_layer", payload: cached.lyp_layer }),
        () => send({ type: "status", message: "Redactando borrador de policy memo…" }),
        () => send({ type: "stage", name: "memo_borrador", payload: cached.memo_borrador }),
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
