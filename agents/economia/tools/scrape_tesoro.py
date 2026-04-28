"""Scraper for Argentine Treasury (Tesoro Nacional) licitación result pages.

Source: https://www.argentina.gob.ar/economia/noticias (filtered by slug).
"""
import re
from typing import Optional

from bs4 import BeautifulSoup, Tag

MESES = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6,
    "julio": 7, "agosto": 8, "septiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12,
}


def _parse_amount(text: str) -> int:
    """Parse '$ 11.427.282' or 'USD 458' into integer."""
    digits = re.sub(r"[^\d]", "", text)
    return int(digits) if digits else 0


def _parse_decimal(text: str) -> float:
    """Parse '2,00%' or '$ 850,60' or 'USD 1.017,72' into float."""
    cleaned = re.sub(r"[^\d,.]", "", text)
    if "," in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".")
    return float(cleaned) if cleaned else 0.0


def _extract_vencimiento(name: str) -> Optional[str]:
    """Extract ISO date from 'VENCIMIENTO 14 DE AGOSTO DE 2026'."""
    m = re.search(r"VENCIMIENTO\s+(\d{1,2})\s+DE\s+(\w+)(?:\s+DE)?\s+(\d{4})", name, re.I)
    if not m:
        return None
    day, month_name, year = m.group(1), m.group(2).lower(), m.group(3)
    month = MESES.get(month_name)
    if not month:
        return None
    return f"{year}-{month:02d}-{int(day):02d}"


def _extract_ticker(name: str) -> Optional[str]:
    """Extract ticker from '(TZXS8 - reapertura)' or '(OPCIÓN N - TICKER - reapertura)'."""
    m = re.search(r"\(([A-Z]{3,5}\d{1,2})\s*-", name)
    if m:
        return m.group(1)
    m = re.search(r"OPCI[ÓO]N\s+\d+\s*-\s*([A-Z]{3,5}\d{1,2})", name, re.I)
    if m:
        return m.group(1)
    return None


def _table_after_header(soup: BeautifulSoup, header_text: str) -> Optional[Tag]:
    """Return first table whose header row contains header_text."""
    for table in soup.find_all("table"):
        if header_text in table.get_text():
            return table
    return None


def _find_totales_pesos_dl(soup: BeautifulSoup) -> dict:
    for table in soup.find_all("table"):
        if "Cantidad de Ofertas" not in table.get_text():
            continue
        if "denominados y con pagos en dólares" in table.get_text():
            continue
        rows = {}
        for tr in table.find_all("tr"):
            cells = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
            if len(cells) >= 4:
                rows[cells[0]] = cells[3]
        return {
            "ofertas_recibidas": _parse_amount(rows.get("Cantidad de Ofertas Recibidas", "0")),
            "vno_ofertado_millones": _parse_amount(rows.get("Total VNO Ofertado (*)", "0")),
            "ve_adjudicado_millones": _parse_amount(rows.get("Total Valor Efectivo Adjudicado (*)", "0")),
        }
    return {}


def _classify_instrumento(name: str) -> str:
    n = name.upper()
    if "LETRA DEL TESORO" in n and "CAPITALIZABLE" in n:
        return "tasa_fija"
    if "AJUSTE POR CER" in n:
        return "cer"
    if "TASA TAMAR" in n:
        return "tamar"
    if "VINCULADO AL DÓLAR" in n or "DOLAR LINKED" in n or "DÓLAR LINKED" in n:
        return "dolar_linked"
    if "DOLARES ESTADOUNIDENSES" in n or "DÓLARES ESTADOUNIDENSES" in n:
        return "usd"
    return "otro"


def _build_lecap_ticker(name: str, venc: Optional[str]) -> str:
    if venc:
        y, m, d = venc.split("-")
        return f"LECAP-{y}-{m}-{d}"
    return "LECAP-?"


def _parse_pesos_dl_instrumentos(soup: BeautifulSoup) -> list[dict]:
    instrumentos = []
    table_headers = ["Instrumento a Tasa Fija", "Instrumentos ajustados por CER",
                     "Instrumento a tasa variable", "Instrumento Dólar Linked"]
    for header in table_headers:
        table = _table_after_header(soup, header)
        if not table:
            continue
        rows = table.find_all("tr")
        for tr in rows[1:]:
            cells = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
            if len(cells) < 7:
                continue
            name = cells[0]
            tipo = _classify_instrumento(name)
            venc = _extract_vencimiento(name)
            ticker = _extract_ticker(name) or (_build_lecap_ticker(name, venc) if tipo == "tasa_fija" else None)
            es_nuevo = "(nueva)" in name.lower() or "nuevo" in name.lower()
            es_reapertura = "reapertura" in name.lower()
            inst = {
                "nombre": name,
                "ticker": ticker,
                "tipo": tipo,
                "vencimiento": venc,
                "vno_ofertado_millones": _parse_amount(cells[1]),
                "vno_adjudicado_millones": _parse_amount(cells[2]),
                "ve_adjudicado_millones": _parse_amount(cells[3]),
                "tirea": _parse_decimal(cells[5]),
                "es_nuevo": es_nuevo,
                "es_reapertura": es_reapertura,
                "moneda": "USD" if cells[2].strip().startswith("USD") else "ARS",
            }
            if tipo == "tasa_fija":
                inst["tem_corte"] = _parse_decimal(cells[4])
            else:
                inst["precio_corte"] = _parse_decimal(cells[4])
            instrumentos.append(inst)
    return instrumentos


def _parse_usd_instrumentos(soup: BeautifulSoup) -> list[dict]:
    instrumentos = []
    table = _table_after_header(soup, "BONAR USD")
    if not table:
        return instrumentos
    rows = table.find_all("tr")
    for tr in rows[1:]:
        cells = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
        if len(cells) < 8:
            continue
        name = cells[0]
        venc = _extract_vencimiento(name)
        instrumentos.append({
            "nombre": name,
            "ticker": _extract_ticker(name),
            "tipo": "usd",
            "vencimiento": venc,
            "vno_ofertado_millones": _parse_amount(cells[1]),
            "vno_adjudicado_millones": _parse_amount(cells[2]),
            "ve_adjudicado_millones": _parse_amount(cells[3]),
            "precio_corte": _parse_decimal(cells[4]),
            "tna": _parse_decimal(cells[5]),
            "tirea": _parse_decimal(cells[6]),
            "es_nuevo": "(nuevo)" in name.lower() or "(nueva)" in name.lower(),
            "es_reapertura": "reapertura" in name.lower(),
            "moneda": "USD",
        })
    return instrumentos


def _parse_conversiones(soup: BeautifulSoup) -> list[dict]:
    conversiones = []
    for table in soup.find_all("table"):
        text = table.get_text(" ", strip=True)
        if "VNO Rescatado del" not in text:
            continue
        header_cells = [td.get_text(" ", strip=True) for td in table.find_all("tr")[0].find_all(["td", "th"])]
        # Last header is "VNO Rescatado del BONCER TZXD6" or similar
        last_header = header_cells[-1]
        m = re.search(r"VNO Rescatado del\s+(?:BONCER|BONO DUAL)\s+([A-Z]{3,5}\d{1,2})", last_header)
        origen = m.group(1) if m else None
        for tr in table.find_all("tr")[1:]:
            cells = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
            if len(cells) < 7:
                continue
            name = cells[0]
            destino = _extract_ticker(name)
            conversiones.append({
                "origen": origen,
                "destino": destino,
                "vno_ofertado_millones": _parse_amount(cells[1]),
                "vno_adjudicado_millones": _parse_amount(cells[2]),
                "tirea": _parse_decimal(cells[5]),
                "vno_rescatado_millones": _parse_amount(cells[6]),
            })
    return conversiones


BASE_URL = "https://www.argentina.gob.ar"
LICITACION_SLUG_RE = re.compile(r"/noticias/(?:resultado|llamado).*licitacion", re.I)


def discover_licitaciones_in_index(html: str) -> list[dict]:
    """Extract licitación URLs from the news index page."""
    soup = BeautifulSoup(html, "html.parser")
    seen = set()
    out = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if not LICITACION_SLUG_RE.search(href):
            continue
        if href in seen:
            continue
        seen.add(href)
        title = a.get_text(" ", strip=True)
        slug = href.rsplit("/", 1)[-1].lower()
        if slug.startswith("resultado"):
            tipo = "resultado"
        elif slug.startswith("llamado"):
            tipo = "llamado"
        else:
            tipo = "otro"
        out.append({
            "url": href if href.startswith("http") else BASE_URL + href,
            "titulo": title,
            "tipo": tipo,
        })
    return out


def render_licitacion_md(parsed: dict) -> str:
    """Render parsed licitación data as clean markdown for human consumption."""
    lines: list[str] = []
    lines.append(f"# Resultado de la Licitación del Tesoro — {parsed.get('fecha_publicacion', '')}")
    lines.append("")
    lines.append(parsed.get("titulo", ""))
    lines.append("")

    totales = parsed.get("totales_pesos_dl", {})
    if totales:
        lines.append("## Totales (pesos + dólar linked + USD)")
        lines.append(f"- Ofertas recibidas: **{totales['ofertas_recibidas']:,}**")
        lines.append(f"- VNO ofertado: **${totales['vno_ofertado_millones']:,} millones**")
        lines.append(f"- VE adjudicado: **${totales['ve_adjudicado_millones']:,} millones**")
        lines.append("")

    instr_pesos = parsed.get("instrumentos_pesos_dl", [])
    if instr_pesos:
        lines.append("## Instrumentos en pesos / dólar linked")
        lines.append("")
        lines.append("| Ticker | Tipo | Vencimiento | VNO Adjudicado (M) | TIREA | Precio/TEM |")
        lines.append("|---|---|---|---|---|---|")
        for i in instr_pesos:
            corte = i.get("tem_corte") or i.get("precio_corte") or 0
            unit = "% TEM" if i["tipo"] == "tasa_fija" else f"{i.get('moneda', 'ARS')}"
            lines.append(
                f"| {i.get('ticker') or '-'} | {i['tipo']} | {i.get('vencimiento') or '-'} "
                f"| {i['vno_adjudicado_millones']:,} | {i['tirea']:.2f}% | {corte:,.2f} {unit} |"
            )
        lines.append("")

    instr_usd = parsed.get("instrumentos_usd", [])
    if instr_usd:
        lines.append("## Instrumentos en dólares (BONAR)")
        lines.append("")
        lines.append("| Nombre | Vencimiento | VNO Adj. (USD M) | Precio | TNA | TIREA |")
        lines.append("|---|---|---|---|---|---|")
        for i in instr_usd:
            lines.append(
                f"| {i['nombre']} | {i.get('vencimiento') or '-'} "
                f"| {i['vno_adjudicado_millones']:,} | {i['precio_corte']:.2f} "
                f"| {i['tna']:.2f}% | {i['tirea']:.2f}% |"
            )
        lines.append("")

    conv = parsed.get("conversiones", [])
    if conv:
        lines.append("## Conversiones")
        lines.append("")
        lines.append("| Origen | Destino | VNO Rescatado (M) | VNO Adjudicado (M) | TIREA |")
        lines.append("|---|---|---|---|---|")
        for c in conv:
            lines.append(
                f"| {c.get('origen') or '-'} | {c.get('destino') or '-'} "
                f"| {c['vno_rescatado_millones']:,} | {c['vno_adjudicado_millones']:,} "
                f"| {c['tirea']:.2f}% |"
            )
        lines.append("")

    return "\n".join(lines)


def parse_tesoro_html(html: str) -> dict:
    """Parse a single Tesoro licitación news page into structured data."""
    soup = BeautifulSoup(html, "html.parser")

    meta = soup.find("meta", attrs={"property": "article:published_time"})
    fecha = meta["content"][:10] if meta else ""

    h2 = soup.select_one(".news__title, h2.news__title")
    titulo = h2.get_text(strip=True) if h2 else ""
    if not titulo:
        og = soup.find("meta", attrs={"property": "og:title"})
        titulo = og["content"] if og else ""

    tipo = "resultado" if "Resultado" in titulo else "llamado" if "Llamado" in titulo else "otro"

    return {
        "fecha_publicacion": fecha,
        "titulo": titulo,
        "tipo": tipo,
        "totales_pesos_dl": _find_totales_pesos_dl(soup),
        "instrumentos_pesos_dl": _parse_pesos_dl_instrumentos(soup),
        "instrumentos_usd": _parse_usd_instrumentos(soup),
        "conversiones": _parse_conversiones(soup),
    }
