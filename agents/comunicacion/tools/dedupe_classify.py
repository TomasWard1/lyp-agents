"""Dedupe + summarize a list of mentions, computing aggregations.

The agent collects raw mentions while browsing media (each is a dict with
medio, vocero, tema, snippet, url, fecha). This script:
  1. Drops dupes (same vocero × medio × ~similar snippet).
  2. Computes aggregations: total, by_tono, by_vocero, by_medio, alcance_total.
  3. Returns the cleaned list + agg block.

The agent is responsible for assigning `tono` per mention before piping it
in — this script does NOT classify; it only tallies.

Usage:
  echo '{"mentions": [...]}' | python dedupe_classify.py
"""
from __future__ import annotations

import json
import re
import sys

TONOS = ["alineado", "neutral", "critico", "ataque_adversario"]


def _normalize_snippet(s: str) -> str:
    s = re.sub(r"\W+", " ", (s or "").lower()).strip()
    return s[:120]  # first 120 chars after norm — catches reposts


def _key(m: dict) -> tuple:
    return (
        (m.get("vocero") or "").lower(),
        (m.get("medio") or "").lower(),
        _normalize_snippet(m.get("snippet", "")),
    )


def dedupe(mentions: list[dict]) -> list[dict]:
    seen: set = set()
    out: list[dict] = []
    for m in mentions:
        k = _key(m)
        if k in seen:
            continue
        seen.add(k)
        out.append(m)
    return out


def aggregate(mentions: list[dict]) -> dict:
    by_tono: dict[str, int] = {t: 0 for t in TONOS}
    by_vocero: dict[str, int] = {}
    by_medio: dict[str, int] = {}
    alcance_total = 0
    for m in mentions:
        t = m.get("tono", "neutral")
        by_tono[t] = by_tono.get(t, 0) + 1
        v = m.get("vocero") or "—"
        by_vocero[v] = by_vocero.get(v, 0) + 1
        med = m.get("medio") or "—"
        by_medio[med] = by_medio.get(med, 0) + 1
        try:
            alcance_total += int(m.get("alcance_estimado", 0) or 0)
        except (TypeError, ValueError):
            pass
    return {
        "total": len(mentions),
        "por_tono": by_tono,
        "por_vocero": dict(sorted(by_vocero.items(), key=lambda x: x[1], reverse=True)),
        "por_medio": dict(sorted(by_medio.items(), key=lambda x: x[1], reverse=True)),
        "alcance_total_estimado": alcance_total,
    }


def main() -> int:
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"invalid JSON on stdin: {e}", file=sys.stderr)
        return 1
    mentions = payload.get("mentions", [])
    deduped = dedupe(mentions)
    print(json.dumps({
        "mentions": deduped,
        "agregaciones": aggregate(deduped),
        "duplicados_descartados": len(mentions) - len(deduped),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
