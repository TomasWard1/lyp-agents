"""Tests for the Tesoro licitación scraper."""
from pathlib import Path

import pytest

from agents.economia.tools.scrape_tesoro import (
    discover_licitaciones_in_index,
    parse_tesoro_html,
    render_licitacion_md,
)

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def html_2026_04_14() -> str:
    return (FIXTURES / "tesoro_2026-04-14.html").read_text(encoding="utf-8")


def test_parse_extracts_publication_date_and_title(html_2026_04_14):
    result = parse_tesoro_html(html_2026_04_14)

    assert result["fecha_publicacion"] == "2026-04-15"
    assert "Resultado de la licitación" in result["titulo"]
    assert result["tipo"] == "resultado"


def test_parse_extracts_pesos_y_dolar_linked_totals(html_2026_04_14):
    result = parse_tesoro_html(html_2026_04_14)
    totales = result["totales_pesos_dl"]

    assert totales["ofertas_recibidas"] == 4733
    assert totales["vno_ofertado_millones"] == 12049211
    assert totales["ve_adjudicado_millones"] == 9920308


def test_parse_extracts_pesos_dl_instrumentos(html_2026_04_14):
    result = parse_tesoro_html(html_2026_04_14)
    instrumentos = result["instrumentos_pesos_dl"]

    # 1 LECAP + 2 CER + 2 TAMAR + 1 dolar linked = 6
    assert len(instrumentos) == 6

    lecap = next(i for i in instrumentos if i.get("ticker") == "LECAP-2026-08-14")
    assert lecap["tipo"] == "tasa_fija"
    assert lecap["vno_adjudicado_millones"] == 4447234
    assert lecap["tem_corte"] == 2.00
    assert lecap["tirea"] == 26.82
    assert lecap["es_nuevo"] is True

    tzxs8 = next(i for i in instrumentos if i.get("ticker") == "TZXS8")
    assert tzxs8["tipo"] == "cer"
    assert tzxs8["vno_adjudicado_millones"] == 1931248
    assert tzxs8["precio_corte"] == 850.60
    assert tzxs8["tirea"] == 7.60
    assert tzxs8["es_reapertura"] is True

    tmf27 = next(i for i in instrumentos if i.get("ticker") == "TMF27")
    assert tmf27["tipo"] == "tamar"
    assert tmf27["tirea"] == 33.33

    tzv28 = next(i for i in instrumentos if i.get("ticker") == "TZV28")
    assert tzv28["tipo"] == "dolar_linked"
    assert tzv28["moneda"] == "USD"


def test_parse_extracts_usd_instrumentos(html_2026_04_14):
    result = parse_tesoro_html(html_2026_04_14)
    usd = result["instrumentos_usd"]

    assert len(usd) == 2

    bonar27 = next(i for i in usd if i["vencimiento"] == "2027-10-29")
    assert bonar27["vno_adjudicado_millones"] == 150
    assert bonar27["precio_corte"] == 1017.72
    assert bonar27["tna"] == 5.00
    assert bonar27["tirea"] == 5.12

    bonar28 = next(i for i in usd if i["vencimiento"] == "2028-10-31")
    assert bonar28["es_nuevo"] is True
    assert bonar28["tna"] == 8.20


def test_parse_extracts_conversiones(html_2026_04_14):
    result = parse_tesoro_html(html_2026_04_14)
    conv = result["conversiones"]

    assert len(conv) == 3

    tzxd6 = next(c for c in conv if c["origen"] == "TZXD6")
    assert tzxd6["destino"] == "TZXM8"
    assert tzxd6["vno_rescatado_millones"] == 4741027
    assert tzxd6["vno_adjudicado_millones"] == 14423443

    tts26 = next(c for c in conv if c["origen"] == "TTS26")
    assert tts26["destino"] == "TMF28"


@pytest.fixture
def index_html() -> str:
    return (FIXTURES / "mecon_noticias_index.html").read_text(encoding="utf-8")


def test_discover_filters_only_licitacion_slugs(index_html):
    found = discover_licitaciones_in_index(index_html)

    assert len(found) >= 5
    for item in found:
        slug = item["url"].rsplit("/", 1)[-1]
        assert "licitacion" in slug.lower() or "resultado" in slug.lower()


def test_discover_classifies_resultado_vs_llamado(index_html):
    found = discover_licitaciones_in_index(index_html)

    resultados = [i for i in found if i["tipo"] == "resultado"]
    llamados = [i for i in found if i["tipo"] == "llamado"]
    assert len(resultados) >= 3
    assert len(llamados) >= 1


def test_discover_includes_url_and_title(index_html):
    found = discover_licitaciones_in_index(index_html)
    sample = found[0]

    assert sample["url"].startswith("https://www.argentina.gob.ar/noticias/")
    assert isinstance(sample["titulo"], str) and len(sample["titulo"]) > 10


def test_render_md_includes_key_data(html_2026_04_14):
    parsed = parse_tesoro_html(html_2026_04_14)

    md = render_licitacion_md(parsed)

    assert "# Resultado de la Licitación" in md
    assert "2026-04-15" in md
    assert "9.920.308" in md or "9,920,308" in md  # VE adjudicado total
    assert "TZXS8" in md
    assert "BONAR" in md or "BONO DEL TESORO" in md
    assert "TZXD6" in md
    assert "TZXM8" in md
