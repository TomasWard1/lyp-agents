"""Keyword-overlap search over the LyP corpus.

Pulled directly from politicas_publicas.match_corpus.score_keyword_overlap so
behavior stays consistent — same ES stemming, accent-insensitive, etc. We
inline the function here to keep the skill bundle self-contained when this
file ships flat without the agents/ package.

Usage:
  python find_lyp_fichas.py "deserción escolar secundaria"
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

CORPUS_DIR = Path(__file__).resolve().parent.parent / "corpus" / "processed"


def _normalize(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.lower()


def _tokens(s: str) -> set[str]:
    s = _normalize(s)
    raw = re.findall(r"[a-z0-9]{4,}", s)
    out: set[str] = set()
    for w in raw:
        if w.endswith("es") and len(w) > 5:
            w = w[:-2]
        elif w.endswith("s") and len(w) > 4:
            w = w[:-1]
        out.add(w)
    return out


def score(query: str, ficha: dict) -> int:
    q = _tokens(query)
    if not q:
        return 0
    haystack = " ".join([
        ficha.get("titulo", ""),
        ficha.get("tema_principal", ""),
        " ".join(ficha.get("subtemas", [])),
        " ".join(ficha.get("keywords", [])),
        " ".join(ficha.get("propuestas_clave", [])),
        ficha.get("argumentos_centrales", ""),
        ficha.get("resumen_ejecutivo", ""),
    ])
    h = _tokens(haystack)
    overlap = len(q & h)
    return int(100 * overlap / max(1, len(q)))


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: find_lyp_fichas.py <query>", file=sys.stderr)
        return 1
    query = " ".join(sys.argv[1:])
    fichas = []
    for p in sorted(CORPUS_DIR.glob("*.json")):
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        s = score(query, d)
        if s > 0:
            fichas.append({
                "id": d.get("id", p.stem),
                "titulo": d.get("titulo", ""),
                "fecha": d.get("fecha", ""),
                "score": s,
                "propuestas_clave": d.get("propuestas_clave", [])[:8],
                "keywords": d.get("keywords", [])[:12],
            })
    fichas.sort(key=lambda f: f["score"], reverse=True)
    print(json.dumps({"query": query, "matches": fichas[:3]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
