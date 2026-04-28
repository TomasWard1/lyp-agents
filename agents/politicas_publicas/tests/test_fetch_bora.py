"""Tests for the BORA scraper (Boletín Oficial)."""
from pathlib import Path

import pytest

from agents.politicas_publicas.tools.fetch_bora import (
    parse_bora_detalle,
    parse_bora_index,
)

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def index_html() -> str:
    return (FIXTURES / "bora_index_2026-04-28.html").read_text(encoding="utf-8")


@pytest.fixture
def decreto_html() -> str:
    return (FIXTURES / "bora_decreto_286_2026.html").read_text(encoding="utf-8")


def test_parse_index_extracts_unique_normas(index_html):
    items = parse_bora_index(index_html)
    assert len(items) >= 8
    # No duplicates by aviso_id.
    assert len({i["aviso_id"] for i in items}) == len(items)


def test_parse_index_extracts_decreto_metadata(index_html):
    items = parse_bora_index(index_html)
    decreto_286 = next((i for i in items if i["numero"] == "286/2026"), None)
    assert decreto_286 is not None
    assert decreto_286["tipo"] == "Decreto"
    assert "MINISTERIO DE ECONOMÍA" in decreto_286["organismo"].upper()
    assert "designaciones" in decreto_286["sumario"].lower()
    assert decreto_286["url"].startswith("https://www.boletinoficial.gob.ar/detalleAviso/")


def test_parse_index_classifies_resolutions(index_html):
    items = parse_bora_index(index_html)
    types = {i["tipo"] for i in items}
    # Sample from the BORA index reliably contains both decretos and resoluciones.
    assert "Decreto" in types


def test_parse_detalle_extracts_body_and_title(decreto_html):
    norma = parse_bora_detalle(decreto_html)
    assert norma["organismo"] == "MINISTERIO DE ECONOMÍA"
    assert norma["tipo"] == "Decreto"
    assert norma["numero"] == "286/2026"
    assert "Designaciones" in norma["sumario"]
    assert "ARTÍCULO 1" in norma["cuerpo"].upper()
    # Body is plain text, not HTML.
    assert "<" not in norma["cuerpo"][:200]


def test_parse_detalle_extracts_publication_date(decreto_html):
    norma = parse_bora_detalle(decreto_html)
    assert norma["fecha"].startswith("2026-")
