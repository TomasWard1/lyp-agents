"""Score a prospect for fit with LyP based on collected signals.

The agent collects signals as it browses trusted sources. This tool just
turns the structured signal list into a numeric score with a breakdown
per dimension. Heuristic, not magic — the agent is the one that judges
WHICH signals are present; this just tallies.

Usage:
  echo '{"signals": [{"dim": "ideologia", "weight": 1.0, "evidence": "..."}]}' | python score_donor.py

Dimensions and weights (sum to 100):
  ideologia          (35) — postura pública pro-mercado
  capacidad          (25) — capacidad financiera, patrimonio público
  precedente         (20) — donaciones previas a entidades alineadas
  red                (10) — vínculos con ecosistema LyP/Atlas
  acceso             (10) — accesibilidad para una primera aproximación

Each signal contributes weight*100 of its dimension's quota, capped per dim.
"""
from __future__ import annotations

import json
import sys

DIMS = {
    "ideologia": 35,
    "capacidad": 25,
    "precedente": 20,
    "red": 10,
    "acceso": 10,
}


def score(signals: list[dict]) -> dict:
    by_dim: dict[str, list[dict]] = {k: [] for k in DIMS}
    for s in signals:
        d = s.get("dim")
        if d in by_dim:
            by_dim[d].append(s)

    breakdown: dict[str, dict] = {}
    total = 0.0
    for dim, max_pts in DIMS.items():
        items = by_dim[dim]
        # Each signal weight is 0..1; we sum and clamp at 1, then scale to dim's max.
        s = min(1.0, sum(float(it.get("weight", 0)) for it in items))
        pts = round(s * max_pts, 1)
        breakdown[dim] = {
            "points": pts,
            "of": max_pts,
            "evidencias": [it.get("evidence", "") for it in items],
        }
        total += pts
    return {"score": round(total), "breakdown": breakdown}


def main() -> int:
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"invalid JSON on stdin: {e}", file=sys.stderr)
        return 1
    signals = payload.get("signals", [])
    print(json.dumps(score(signals), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
