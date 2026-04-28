/**
 * POST /api/agents/politicas-publicas/run
 *
 * Always serves from agents/politicas_publicas/cached_demo.json — the cards
 * payload is pre-computed (the live pipeline takes 60-90s and we want the
 * workshop demo to feel instant). We replay status events spaced over ~10s
 * so the audience sees the agent "thinking" before the result lands.
 *
 * To refresh the cache:
 *   .venv/bin/python -m agents.politicas_publicas.tools.run_pp --demo --top-k 3 \
 *     > agents/politicas_publicas/cached_demo.json
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CACHE_PATH = join(process.cwd(), "agents/politicas_publicas/cached_demo.json");
const REPLAY_TOTAL_MS = 10_000;

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

type Card = { tipo: string; numero: string };
type Cached = { total: number; cards: Card[] };

function buildSteps(cached: Cached): string[] {
  const steps: string[] = [
    "Buscando decretos en el Boletín Oficial…",
    `Recuperados ${cached.total} decretos. Cruzando con el corpus LyP…`,
  ];
  cached.cards.forEach((c, i) => {
    steps.push(`Analizando ${c.tipo} ${c.numero} (${i + 1}/${cached.total})…`);
  });
  steps.push("Listo.");
  return steps;
}

export async function POST() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (p: unknown) => controller.enqueue(encoder.encode(sse(p)));

      if (!existsSync(CACHE_PATH)) {
        send({ type: "error", message: "Cache vacío. Corré: npm run cache:pp" });
        send({ type: "done" });
        controller.close();
        return;
      }

      const cached: Cached = JSON.parse(readFileSync(CACHE_PATH, "utf-8"));
      const steps = buildSteps(cached);
      // Spread the status events over REPLAY_TOTAL_MS, holding the cards
      // emission until the very end so the accordion lands together with
      // "Listo." for that magic-moment effect.
      const interval = REPLAY_TOTAL_MS / Math.max(1, steps.length - 1);
      for (let i = 0; i < steps.length; i++) {
        send({ type: "status", message: steps[i] });
        if (i < steps.length - 1) {
          await new Promise((r) => setTimeout(r, interval));
        }
      }
      send({ type: "cards", payload: cached });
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
