"""End-to-end runner for Políticas Públicas.

Pulls the latest BORA primera-sección normas, hydrates each with its full
body, runs them through the matcher against the LyP corpus, and prints a
JSON list of cards (one per norma, including its matches if any).

Usage:
  python -m agents.politicas_publicas.tools.run_pp [--limit N]
"""
from __future__ import annotations

import argparse
import json
import sys

from agents.politicas_publicas.tools.fetch_bora import discover_recent_normas, fetch_demo_normas
from agents.politicas_publicas.tools.match_corpus import match_norma_against_corpus


def _card(norma: dict, matches: list[dict]) -> dict:
    """Compact card per norma — meta on the tile, matches inside the accordion."""
    top = matches[0] if matches else None
    nivel = top["nivel"] if top else "ninguno"
    return {
        "tipo": norma.get("tipo"),
        "numero": norma.get("numero"),
        "organismo": norma.get("organismo"),
        "fecha": norma.get("fecha") or norma.get("fecha_index"),
        "sumario": norma.get("sumario"),
        "url": norma.get("url"),
        "nivel": nivel,
        "score": top["score"] if top else 0,
        "razon": top["razon"] if top else "",
        "matches": matches,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=10, help="Normas to evaluate (default: 10)")
    parser.add_argument("--top-k", type=int, default=3, help="Candidate fichas per norma")
    parser.add_argument("--demo", action="store_true",
                        help="Use the curated set of 2024 reform normas instead of today's BORA")
    args = parser.parse_args()

    def progress(msg: str) -> None:
        # stderr is consumed by the Next.js route as live status updates.
        print(f"PROGRESS\t{msg}", file=sys.stderr, flush=True)

    progress("Buscando decretos en el Boletín Oficial…")
    if args.demo:
        normas = fetch_demo_normas()
    else:
        normas = discover_recent_normas(limit=args.limit, with_body=True)
    progress(f"Recuperados {len(normas)} decretos. Cruzando con el corpus LyP…")

    cards = []
    for i, n in enumerate(normas, 1):
        if n.get("fetch_error"):
            cards.append(_card(n, []))
            continue
        progress(f"Analizando {n.get('tipo','')} {n.get('numero','')} ({i}/{len(normas)})…")
        matches = match_norma_against_corpus(n, top_k=args.top_k)
        cards.append(_card(n, matches))

    nivel_rank = {"alto": 3, "parcial": 2, "contextual": 1, "ninguno": 0}
    cards.sort(key=lambda c: (nivel_rank.get(c["nivel"], 0), c["score"]), reverse=True)

    summary = {
        "fecha": cards[0]["fecha"] if cards else "",
        "total": len(cards),
        "con_match": sum(1 for c in cards if c["matches"]),
        "alto": sum(1 for c in cards if c["nivel"] == "alto"),
        "parcial": sum(1 for c in cards if c["nivel"] == "parcial"),
        "contextual": sum(1 for c in cards if c["nivel"] == "contextual"),
        "cards": cards,
    }
    print(json.dumps(summary, ensure_ascii=False, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
