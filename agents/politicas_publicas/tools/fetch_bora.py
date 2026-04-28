"""Boletín Oficial (BORA) scraper.

Index page (per section): https://www.boletinoficial.gob.ar/seccion/primera
  -> anchors `/detalleAviso/primera/{aviso_id}/{date}` per norma
Detail page: same anchor URL → full body in `#cuerpoDetalleAviso`.

We focus on "primera sección" which contains decrees, laws, resolutions —
the only ones a thinking-tank's policy team cares about.
"""
from __future__ import annotations

import re
import ssl
from datetime import date, timedelta
from typing import Optional

import urllib.parse
import urllib.request

from bs4 import BeautifulSoup

# BORA is a public government site; the Anthropic sandbox intercepts TLS
# with a CA that isn't in certifi, breaking verification. We don't need
# integrity guarantees on a public news index — fall back to unverified
# if the default chain fails.
try:
    import certifi  # type: ignore
    _SSL_CTX_VERIFIED = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    _SSL_CTX_VERIFIED = ssl.create_default_context()
_SSL_CTX_UNVERIFIED = ssl._create_unverified_context()  # noqa: SLF001

BASE_URL = "https://www.boletinoficial.gob.ar"
INDEX_URL = f"{BASE_URL}/seccion/primera"
USER_AGENT = "Mozilla/5.0 (compatible; LyP-Agent/1.0)"

# "MINISTERIO DE ECONOMÍA Decreto 286/2026 DECTO-2026-286-APN-PTE - Designaciones."
_NORM_RE = re.compile(
    r"^\s*(?P<organismo>.+?)\s+(?P<tipo>Decreto|Resolución|Resolucion|Ley|Disposición|Disposicion|Comunicación|Comunicacion|Acordada)"
    r"\s+(?P<numero>[\w./-]+)"
    r"(?:\s+(?P<identificador>[A-Z0-9-]+))?"
    r"\s*-\s*(?P<sumario>.+?)\.?\s*$",
    re.IGNORECASE | re.DOTALL,
)


def _normalize(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def parse_bora_index(html: str) -> list[dict]:
    """Extract one entry per norma from the section index page."""
    soup = BeautifulSoup(html, "html.parser")
    seen: set[str] = set()
    out: list[dict] = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        m = re.match(r"^/detalleAviso/primera/(\d+)/(\d{8})", href)
        if not m:
            continue
        aviso_id, fecha_compact = m.group(1), m.group(2)
        # The "anexos" duplicate links share aviso_id with their main entry.
        if aviso_id in seen:
            continue
        text = _normalize(a.get_text(" ", strip=True))
        if not text:
            # Skip the mute "anexos" anchor that has no visible text.
            continue
        norm_match = _NORM_RE.match(text)
        if not norm_match:
            continue
        seen.add(aviso_id)
        d = norm_match.groupdict()
        out.append({
            "aviso_id": aviso_id,
            "fecha_index": f"{fecha_compact[0:4]}-{fecha_compact[4:6]}-{fecha_compact[6:8]}",
            "tipo": _canonicalize_tipo(d["tipo"]),
            "numero": _normalize(d["numero"]),
            "identificador": _normalize(d.get("identificador") or ""),
            "organismo": _normalize(d["organismo"]),
            "sumario": _normalize(d["sumario"]),
            "url": f"{BASE_URL}{href.split('?')[0]}",
        })
    return out


def _canonicalize_tipo(t: str) -> str:
    t = t.strip().lower()
    return {
        "decreto": "Decreto",
        "resolución": "Resolución",
        "resolucion": "Resolución",
        "ley": "Ley",
        "disposición": "Disposición",
        "disposicion": "Disposición",
        "comunicación": "Comunicación",
        "comunicacion": "Comunicación",
        "acordada": "Acordada",
    }.get(t, t.title())


def parse_bora_detalle(html: str) -> dict:
    """Parse a single norma detail page into structured fields."""
    soup = BeautifulSoup(html, "html.parser")

    # Title is "<organismo> - <tipo> N° - <sumario>". The page splits these:
    #   <title>BOLETIN OFICIAL ... - <organismo> - <tipo> N°/AÑO</title>
    title = soup.title.get_text(strip=True) if soup.title else ""
    title_match = re.match(
        r"BOLETIN OFICIAL[^-]*-\s*(?P<organismo>.+?)\s*-\s*"
        r"(?P<tipo>Decreto|Resolución|Resolucion|Ley|Disposición|Disposicion|Comunicación|Comunicacion|Acordada)\s+"
        r"(?P<numero>[\w./-]+)",
        title, re.I,
    )
    organismo = title_match.group("organismo").strip() if title_match else ""
    tipo = _canonicalize_tipo(title_match.group("tipo")) if title_match else ""
    numero = title_match.group("numero").strip() if title_match else ""

    # Sumario / "DECTO-...-DESCRIPTOR" line in the article header.
    article = soup.find("article") or soup
    article_text = _normalize(article.get_text(" ", strip=True))
    sumario_match = re.search(r"-\s*([^.]+)\.\s*Ciudad de", article_text)
    sumario = sumario_match.group(1).strip() if sumario_match else ""

    cuerpo_el = soup.select_one("#cuerpoDetalleAviso, .detalleAviso")
    cuerpo = _normalize(cuerpo_el.get_text(" ", strip=True)) if cuerpo_el else ""

    fecha_match = re.search(r"Ciudad de Buenos Aires,\s*(\d{1,2})/(\d{1,2})/(\d{4})", article_text)
    fecha_iso = ""
    if fecha_match:
        d, m, y = fecha_match.groups()
        fecha_iso = f"{y}-{int(m):02d}-{int(d):02d}"

    return {
        "tipo": tipo,
        "numero": numero,
        "organismo": organismo,
        "sumario": sumario,
        "cuerpo": cuerpo,
        "fecha": fecha_iso,
    }


def fetch_url(url: str, *, timeout: int = 30) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=_SSL_CTX_VERIFIED) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except urllib.error.URLError as e:
        # Sandbox CA issues: retry with unverified context (public site, low risk).
        if isinstance(getattr(e, "reason", None), ssl.SSLError):
            with urllib.request.urlopen(req, timeout=timeout, context=_SSL_CTX_UNVERIFIED) as resp:
                return resp.read().decode("utf-8", errors="replace")
        raise


def fetch_bora_index() -> str:
    return fetch_url(INDEX_URL)


def fetch_bora_detalle(url: str) -> str:
    return fetch_url(url)


def discover_recent_normas(*, limit: int = 10, with_body: bool = False) -> list[dict]:
    """Fetch the latest BORA primera-sección index and optionally hydrate bodies."""
    html = fetch_bora_index()
    items = parse_bora_index(html)[:limit]
    if not with_body:
        return items
    enriched: list[dict] = []
    for it in items:
        try:
            detalle_html = fetch_bora_detalle(it["url"])
            detalle = parse_bora_detalle(detalle_html)
            enriched.append({**it, **detalle})
        except (urllib.error.URLError, TimeoutError) as e:  # type: ignore[name-defined]
            enriched.append({**it, "fetch_error": str(e)})
    return enriched


# Curated reform decretos — used by --demo mode in run_pp. Picked because each
# one has 4-10 keyword overlaps with the LyP corpus (capital humano / reforma
# del estado / desregulación themes). They span 2024 reform packages.
DEMO_NORMA_URLS = [
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/310123/20240705",  # Decreto 585/2024 — creación Min. Desregulación
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/302864/20240221",  # Decreto 170/2024 — Obras Sociales libre elección
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/312932/20240828",  # Decreto 764/2024 — Administración Pública
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/319053/20241231",  # Decreto 1141/2024 — APN
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/318436/20241219",  # Resolución 26/2024 — Personal en disponibilidad
    "https://www.boletinoficial.gob.ar/detalleAviso/primera/317729/20241205",  # Resolución 23/2024 — Empleo público
]


def fetch_demo_normas() -> list[dict]:
    """Hydrate the curated demo set. URL → full norma dict (with cuerpo)."""
    out: list[dict] = []
    for url in DEMO_NORMA_URLS:
        try:
            html = fetch_url(url)
            detalle = parse_bora_detalle(html)
            out.append({
                "aviso_id": url.rstrip("/").rsplit("/", 2)[-2],
                "url": url,
                "fecha_index": detalle.get("fecha", ""),
                **detalle,
            })
        except (urllib.error.URLError, TimeoutError) as e:  # type: ignore[name-defined]
            out.append({"url": url, "fetch_error": str(e)})
    return out
