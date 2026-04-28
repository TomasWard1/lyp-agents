"""Process LyP proposal PDFs into structured fichas (one-shot, idempotent).

Each PDF in corpus/raw/ → corpus/processed/<slug>.json with the canonical
ficha shape. Skips PDFs whose ficha already exists and is newer than the PDF.

Uses the Anthropic API directly (PDFs go as base64 document blocks; Claude
reads them natively). Sonnet 4.6 is cheap and accurate enough for this.

Usage:
  python -m agents.politicas_publicas.tools.process_corpus
  python -m agents.politicas_publicas.tools.process_corpus --force
  python -m agents.politicas_publicas.tools.process_corpus path/to/specific.pdf
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import ssl
import urllib.request
import urllib.error

# macOS Python 3.13 ships without the system root CA bundle wired up by
# default. certifi has them; fall back to the system openssl context if
# certifi isn't installed.
try:
    import certifi  # type: ignore
    _SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    _SSL_CTX = ssl.create_default_context()

ROOT = Path(__file__).resolve().parents[3]
RAW_DIR = ROOT / "agents/politicas_publicas/corpus/raw"
PROCESSED_DIR = ROOT / "agents/politicas_publicas/corpus/processed"
INDEX_PATH = ROOT / "agents/politicas_publicas/corpus/index.json"

MODEL = "claude-haiku-4-5"  # cheap + higher rate-limit headroom for batch ficha extraction
API = "https://api.anthropic.com/v1/messages"

SYSTEM = """Sos un analista de Fundación Libertad y Progreso. Recibís un PDF de una propuesta, libro o nota de la fundación. Tu tarea: extraer una ficha estructurada que sirva para detectar coincidencias entre esta propuesta y normativas que publique el Estado argentino.

Devolvé EXCLUSIVAMENTE un objeto JSON con esta forma — sin texto antes ni después, sin code fences:

{
  "id": "slug-corto-en-kebab-case",
  "titulo": "título completo de la propuesta",
  "fecha": "YYYY-MM o YYYY si no se conoce el mes",
  "autores": ["..."],
  "tema_principal": "una de: economia | tributario | laboral | salud | educacion | justicia | seguridad | comercio_exterior | regulacion | desregulacion | reforma_estado | monetario | fiscal | otro",
  "subtemas": ["máx 5 subtemas concretos"],
  "tipo_documento": "propuesta_legislativa | informe | libro | nota_opinion | dictamen | otro",
  "resumen_ejecutivo": "2-3 oraciones, ~80 palabras, sin marketing",
  "propuestas_clave": [
    "una oración por propuesta concreta. Máx 8. Estilo accionable: 'Eliminar X', 'Establecer Y', 'Modificar Z para...'."
  ],
  "argumentos_centrales": "1-2 párrafos. Por qué LyP propone esto, qué problema resuelve, evidencia.",
  "keywords": ["12-20 términos en minúscula que aparecerían en una norma sobre el mismo tema"],
  "instrumentos_juridicos": ["si la propuesta indica un tipo concreto: ley | decreto | resolucion | reforma_constitucional | tratado | otro"],
  "destinatarios": ["min_economia | min_salud | min_justicia | bcra | afip | congreso | poder_ejecutivo | etc"]
}

Reglas:
- Si un campo no se puede inferir con confianza, usalo como string vacío "" o lista vacía [].
- Las propuestas_clave son la mina de oro: extraelas literales del documento, redactadas como acción.
- En keywords incluí sinónimos comunes y términos técnicos que un decreto sobre el mismo tema usaría.
- NO inventes datos.
"""


def slugify(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"[áàä]", "a", s)
    s = re.sub(r"[éèë]", "e", s)
    s = re.sub(r"[íìï]", "i", s)
    s = re.sub(r"[óòö]", "o", s)
    s = re.sub(r"[úùü]", "u", s)
    s = re.sub(r"[ñ]", "n", s)
    s = re.sub(r"[^a-z0-9\s-]", "", s)
    s = re.sub(r"\s+", "-", s)
    s = re.sub(r"-+", "-", s)
    return s[:80].strip("-")


@dataclass
class ProcessResult:
    pdf: Path
    ficha_path: Path
    skipped: bool
    ficha: Optional[dict]
    error: Optional[str] = None


def _load_dotenv() -> None:
    env_path = ROOT / ".env.local"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        m = re.match(r"^([A-Z_]+)=(.*)$", line)
        if m and not os.environ.get(m.group(1)):
            os.environ[m.group(1)] = m.group(2)


def _ficha_path_for(pdf: Path) -> Path:
    return PROCESSED_DIR / f"{pdf.stem}.json"


def _is_fresh(pdf: Path, ficha_path: Path) -> bool:
    return ficha_path.exists() and ficha_path.stat().st_mtime >= pdf.stat().st_mtime


def _extract_json(text: str) -> dict:
    """Parse the model's response, tolerating accidental code fences and trailing prose."""
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```\s*$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # Last-resort: scan from first `{` and balance braces (string-aware).
    start = text.find("{")
    if start < 0:
        raise json.JSONDecodeError("no opening brace", text, 0)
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
    raise json.JSONDecodeError("unbalanced braces", text, len(text))


PDF_PAGE_LIMIT = 95  # Claude API caps at 100; leave headroom


import time as _time


def _call_claude(content_blocks: list, hint: str, *, max_attempts: int = 5) -> tuple[Optional[dict], Optional[str]]:
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        return None, "ANTHROPIC_API_KEY not set (check .env.local)"
    body = json.dumps({
        "model": MODEL,
        "max_tokens": 4096,
        "system": SYSTEM,
        "messages": [{"role": "user", "content": content_blocks}],
    }).encode("utf-8")
    headers = {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    last_err: Optional[str] = None
    for attempt in range(1, max_attempts + 1):
        req = urllib.request.Request(API, data=body, method="POST", headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=240, context=_SSL_CTX) as resp:
                payload = json.loads(resp.read())
            text = "".join(b.get("text", "") for b in payload.get("content", []) if b.get("type") == "text")
            try:
                return _extract_json(text), None
            except json.JSONDecodeError as e:
                return None, f"Bad JSON from model ({hint}): {e}\n---\n{text[:400]}"
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace") if e.code != 429 else ""
            if e.code in (429, 529, 500, 502, 503, 504) and attempt < max_attempts:
                wait = int(e.headers.get("retry-after", "0") or 0)
                if not wait:
                    wait = min(60, 2 ** attempt)
                print(f"  ⏳ {hint}: HTTP {e.code}, sleeping {wait}s (attempt {attempt}/{max_attempts})")
                _time.sleep(wait)
                continue
            last_err = f"HTTP {e.code} ({hint}): {err_body[:300]}"
            break
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < max_attempts:
                wait = min(30, 2 ** attempt)
                print(f"  ⏳ {hint}: {e}, sleeping {wait}s (attempt {attempt}/{max_attempts})")
                _time.sleep(wait)
                continue
            last_err = f"network {hint}: {e}"
            break
    return None, last_err or "unknown error"


def _detect_chapters(pdf: Path) -> list[tuple[int, int, str]]:
    """Heuristically split a long PDF into chapters by ALL-CAPS first-line markers.
    Returns [(start_page_0idx, end_page_0idx_exclusive, title), ...] covering the whole doc.
    """
    from pypdf import PdfReader  # type: ignore
    r = PdfReader(str(pdf))
    n = len(r.pages)
    BOILERPLATE = ("FUNDACIÓN", "LIBERTAD Y PROGRESO", "EL CAMINO HACIA EL CAMBIO")
    starts: list[tuple[int, str]] = []
    for i, page in enumerate(r.pages):
        text = page.extract_text() or ""
        first_lines = [l.strip() for l in text.split("\n") if l.strip()][:5]
        for ln in first_lines:
            if not (ln.isupper() and 12 <= len(ln) <= 80):
                continue
            if any(b in ln for b in BOILERPLATE):
                continue
            # Skip if too close to the previous starter (< 8 pp): avoid sub-headings
            if starts and i - starts[-1][0] < 8:
                continue
            starts.append((i, ln.title()))
            break
    if not starts:
        return [(0, n, pdf.stem)]
    # Drop a leading TOC/intro slice if very short
    if starts[0][0] > 0:
        starts.insert(0, (0, "Introducción"))
    chunks = []
    for idx, (start, title) in enumerate(starts):
        end = starts[idx + 1][0] if idx + 1 < len(starts) else n
        chunks.append((start, end, title))
    # Merge tiny tail chapters (< 3 pages) into the previous one
    merged: list[tuple[int, int, str]] = []
    for c in chunks:
        if merged and c[1] - c[0] < 3:
            prev = merged.pop()
            merged.append((prev[0], c[1], prev[2]))
        else:
            merged.append(c)
    return merged


def _extract_pages_text(pdf: Path, start: int, end: int) -> str:
    from pypdf import PdfReader  # type: ignore
    r = PdfReader(str(pdf))
    out = []
    for i in range(start, end):
        try:
            t = r.pages[i].extract_text() or ""
        except Exception:
            t = ""
        out.append(f"[p.{i+1}]\n{t}")
    return "\n\n".join(out)


def process_pdf(pdf: Path, *, force: bool = False) -> list[ProcessResult]:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    from pypdf import PdfReader  # type: ignore
    page_count = len(PdfReader(str(pdf)).pages)

    if page_count <= PDF_PAGE_LIMIT:
        return [_process_single(pdf, force=force)]

    # Big book: split by chapters and process each as text input.
    chapters = _detect_chapters(pdf)
    print(f"  ↳ {pdf.name} has {page_count} pp, splitting into {len(chapters)} chapters")
    out: list[ProcessResult] = []
    for idx, (start, end, title) in enumerate(chapters, 1):
        ficha_path = PROCESSED_DIR / f"{pdf.stem}__cap{idx:02d}-{slugify(title)}.json"
        if not force and ficha_path.exists() and ficha_path.stat().st_mtime >= pdf.stat().st_mtime:
            out.append(ProcessResult(pdf=pdf, ficha_path=ficha_path, skipped=True,
                                      ficha=json.loads(ficha_path.read_text())))
            continue
        text = _extract_pages_text(pdf, start, end)
        hint = f"{pdf.stem}/cap{idx}"
        prompt = (
            f"Origen: capítulo {idx} ('{title}') del libro '{pdf.stem}', páginas {start+1}-{end}.\n\n"
            f"Texto del capítulo:\n\n{text}\n\n"
            "Procesá este capítulo y devolveme la ficha JSON."
        )
        ficha, err = _call_claude([{"type": "text", "text": prompt}], hint)
        if err:
            out.append(ProcessResult(pdf=pdf, ficha_path=ficha_path, skipped=False, ficha=None, error=err))
            continue
        assert ficha is not None
        ficha["id"] = ficha.get("id") or slugify(f"{pdf.stem}-cap{idx}-{title}")
        ficha["fuente_pdf"] = f"corpus/raw/{pdf.name}"
        ficha["origen_capitulo"] = {"numero": idx, "titulo": title, "paginas": [start + 1, end]}
        ficha_path.write_text(json.dumps(ficha, ensure_ascii=False, indent=2))
        out.append(ProcessResult(pdf=pdf, ficha_path=ficha_path, skipped=False, ficha=ficha))
    return out


def _process_single(pdf: Path, *, force: bool) -> ProcessResult:
    out = _ficha_path_for(pdf)
    if not force and _is_fresh(pdf, out):
        return ProcessResult(pdf=pdf, ficha_path=out, skipped=True, ficha=json.loads(out.read_text()))
    pdf_b64 = base64.standard_b64encode(pdf.read_bytes()).decode("ascii")
    blocks = [
        {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64}},
        {"type": "text", "text": f"Filename original: {pdf.name}\n\nProcesá este PDF y devolveme la ficha JSON."},
    ]
    ficha, err = _call_claude(blocks, pdf.name)
    if err:
        return ProcessResult(pdf=pdf, ficha_path=out, skipped=False, ficha=None, error=err)
    assert ficha is not None
    ficha["id"] = ficha.get("id") or slugify(pdf.stem)
    ficha["fuente_pdf"] = f"corpus/raw/{pdf.name}"
    out.write_text(json.dumps(ficha, ensure_ascii=False, indent=2))
    return ProcessResult(pdf=pdf, ficha_path=out, skipped=False, ficha=ficha)


def rebuild_index() -> dict:
    """Combine all fichas into a single searchable index."""
    items = []
    for ficha_path in sorted(PROCESSED_DIR.glob("*.json")):
        ficha = json.loads(ficha_path.read_text())
        items.append({
            "id": ficha.get("id"),
            "titulo": ficha.get("titulo"),
            "fecha": ficha.get("fecha"),
            "tema_principal": ficha.get("tema_principal"),
            "subtemas": ficha.get("subtemas", []),
            "keywords": ficha.get("keywords", []),
            "fuente_pdf": ficha.get("fuente_pdf"),
            "ficha_file": f"corpus/processed/{ficha_path.name}",
        })
    index = {"count": len(items), "items": items}
    INDEX_PATH.write_text(json.dumps(index, ensure_ascii=False, indent=2))
    return index


def main() -> int:
    _load_dotenv()
    parser = argparse.ArgumentParser()
    parser.add_argument("paths", nargs="*", help="Specific PDFs (default: all of corpus/raw)")
    parser.add_argument("--force", action="store_true", help="Reprocess even if up-to-date")
    args = parser.parse_args()

    targets: list[Path]
    if args.paths:
        targets = [Path(p).resolve() for p in args.paths]
    else:
        targets = sorted(RAW_DIR.glob("*.pdf"))
    if not targets:
        print(f"(empty) drop PDFs in {RAW_DIR}/ then run again.")
        return 0

    failed = 0
    for pdf in targets:
        results = process_pdf(pdf, force=args.force)
        for result in results:
            if result.error:
                failed += 1
                print(f"✗ {pdf.name} → {result.ficha_path.name}: {result.error}")
            elif result.skipped:
                print(f"· {result.ficha_path.name} (cached)")
            else:
                tema = result.ficha and result.ficha.get("tema_principal", "?")
                print(f"✓ {result.ficha_path.name} [{tema}]")

    index = rebuild_index()
    print(f"\nindex: {index['count']} fichas → {INDEX_PATH.relative_to(ROOT)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
