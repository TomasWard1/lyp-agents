"""Match a normativa (BORA) against the LyP corpus.

Two stages:
  1) Pure: keyword-overlap pre-filter to pick top-K candidate fichas.
  2) Network: LLM-as-judge — Claude evaluates each candidate against the
     norma and returns a structured match (nivel + score + razones).

Public:
  - score_keyword_overlap(norma_text, ficha) -> int
  - find_candidates(norma_text, corpus_index, top_k) -> list[dict]
  - judge_match(norma, ficha) -> dict (network)
  - match_norma_against_corpus(norma, corpus_index, top_k) -> list[dict]
"""
from __future__ import annotations

import json
import os
import re
import ssl
import unicodedata
from pathlib import Path
from typing import Optional

import urllib.error
import urllib.request

try:
    import certifi  # type: ignore
    _SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    _SSL_CTX = ssl.create_default_context()

API = "https://api.anthropic.com/v1/messages"
MODEL = "claude-haiku-4-5"

ROOT = Path(__file__).resolve().parents[3]
CORPUS_DIR = ROOT / "agents/politicas_publicas/corpus"
INDEX_PATH = CORPUS_DIR / "index.json"


def _strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def _normalize(s: str) -> str:
    return _strip_accents(s.lower())


def _stem(word: str) -> str:
    """Crude ES stemmer: strip trailing -es / -s for plural matching."""
    if len(word) > 4 and word.endswith("es"):
        return word[:-2]
    if len(word) > 3 and word.endswith("s"):
        return word[:-1]
    return word


def _word_set(text: str) -> set[str]:
    return {_stem(w) for w in re.findall(r"[a-z0-9]+", _normalize(text))}


def score_keyword_overlap(norma_text: str, ficha: dict) -> int:
    """Number of unique ficha keywords whose words all appear (stemmed) in the norma."""
    norm_words = _word_set(norma_text)
    hits = set()
    for kw in ficha.get("keywords", []):
        if not kw:
            continue
        kw_words = _word_set(kw)
        if kw_words and kw_words <= norm_words:
            hits.add(kw.lower())
    return len(hits)


def find_candidates(norma_text: str, corpus_index: dict, *, top_k: int = 5) -> list[dict]:
    """Pre-filter: rank fichas by keyword overlap and return top_k with score>0."""
    scored = []
    for ficha in corpus_index.get("items", []):
        s = score_keyword_overlap(norma_text, ficha)
        if s > 0:
            scored.append({**ficha, "overlap_score": s})
    scored.sort(key=lambda x: x["overlap_score"], reverse=True)
    return scored[:top_k]


JUDGE_SYSTEM = """Sos un analista de Fundación Libertad y Progreso. Recibís UNA normativa argentina nueva (decreto, ley o resolución) y UNA propuesta histórica de la fundación. Tu tarea: decidir si la normativa coincide con la propuesta y en qué medida.

Devolvé EXCLUSIVAMENTE un objeto JSON, sin texto antes ni después:

{
  "nivel": "alto" | "parcial" | "contextual" | "ninguno",
  "score": 0-100,
  "razon": "1-2 oraciones explicando el match o su ausencia",
  "coincidencias": ["bullet point por coincidencia concreta. Vacío si nivel=ninguno."],
  "diferencias": ["bullet point por diferencia notable de alcance/plazo/exenciones. Vacío si no aplica."]
}

Reglas:
- nivel="alto": la normativa implementa la propuesta tal cual o con cambios menores
- nivel="parcial": implementa parte de la propuesta o la implementa con diferencias importantes
- nivel="contextual": misma área temática pero acción distinta
- nivel="ninguno": no hay relación real (override del filtro de keywords si fuera falso positivo)
- score: alto 75-100, parcial 40-74, contextual 15-39, ninguno 0-14
- En diferencias destacá: alcance distinto, plazos extendidos, exenciones extras, organismos distintos."""


def _load_dotenv() -> None:
    env_path = ROOT / ".env.local"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        m = re.match(r"^([A-Z_]+)=(.*)$", line)
        if m and not os.environ.get(m.group(1)):
            os.environ[m.group(1)] = m.group(2)


def _load_full_ficha(ficha_meta: dict) -> dict:
    """Load the full ficha JSON given an index entry."""
    rel = ficha_meta.get("ficha_file")
    if not rel:
        return ficha_meta
    p = CORPUS_DIR / rel.removeprefix("corpus/")
    if not p.exists():
        return ficha_meta
    return json.loads(p.read_text())


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```\s*$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        if start < 0:
            raise
        depth = 0
        in_str = False
        esc = False
        for i in range(start, len(text)):
            c = text[i]
            if esc:
                esc = False
                continue
            if c == "\\" and in_str:
                esc = True
                continue
            if c == '"':
                in_str = not in_str
                continue
            if in_str:
                continue
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    return json.loads(text[start : i + 1])
        raise


def judge_match(norma: dict, ficha: dict) -> dict:
    """Ask Claude to score the ficha against the norma. Returns a match dict."""
    _load_dotenv()
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY not set")

    norma_brief = (
        f"Tipo: {norma.get('tipo', '')} {norma.get('numero', '')}\n"
        f"Organismo: {norma.get('organismo', '')}\n"
        f"Sumario: {norma.get('sumario', '')}\n"
        f"Cuerpo:\n{(norma.get('cuerpo', '') or '')[:6000]}"
    )
    ficha_brief = (
        f"Título: {ficha.get('titulo', '')}\n"
        f"Tema: {ficha.get('tema_principal', '')}\n"
        f"Resumen: {ficha.get('resumen_ejecutivo', '')}\n"
        f"Propuestas clave:\n- " + "\n- ".join(ficha.get("propuestas_clave", []) or [])
    )

    body = json.dumps({
        "model": MODEL,
        "max_tokens": 1024,
        "system": JUDGE_SYSTEM,
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": f"NORMATIVA:\n{norma_brief}\n\nPROPUESTA LyP:\n{ficha_brief}"}
            ],
        }],
    }).encode("utf-8")

    req = urllib.request.Request(API, data=body, method="POST", headers={
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    })
    with urllib.request.urlopen(req, timeout=120, context=_SSL_CTX) as resp:
        payload = json.loads(resp.read())
    text = "".join(b.get("text", "") for b in payload.get("content", []) if b.get("type") == "text")
    judgment = _extract_json(text)
    return {
        "nivel": judgment.get("nivel", "ninguno"),
        "score": int(judgment.get("score", 0)),
        "razon": judgment.get("razon", ""),
        "coincidencias": judgment.get("coincidencias", []) or [],
        "diferencias": judgment.get("diferencias", []) or [],
        "ficha_id": ficha.get("id"),
        "ficha_titulo": ficha.get("titulo"),
        "ficha_fecha": ficha.get("fecha"),
        "fuente_pdf": ficha.get("fuente_pdf"),
    }


def match_norma_against_corpus(
    norma: dict, corpus_index: Optional[dict] = None, *, top_k: int = 4
) -> list[dict]:
    """Full pipeline: keyword filter → LLM judge → return matches sorted by score."""
    if corpus_index is None:
        corpus_index = json.loads(INDEX_PATH.read_text())
    haystack = " ".join([
        norma.get("sumario", ""),
        norma.get("cuerpo", ""),
        norma.get("organismo", ""),
    ])
    candidates = find_candidates(haystack, corpus_index, top_k=top_k)
    matches: list[dict] = []
    for cand in candidates:
        ficha = _load_full_ficha(cand)
        try:
            judgment = judge_match(norma, ficha)
        except Exception as e:
            judgment = {
                "nivel": "ninguno", "score": 0, "razon": f"judge_error: {e}",
                "coincidencias": [], "diferencias": [], "ficha_id": ficha.get("id"),
                "ficha_titulo": ficha.get("titulo"),
            }
        if judgment["nivel"] == "ninguno":
            continue
        matches.append(judgment)
    matches.sort(key=lambda m: m["score"], reverse=True)
    return matches
