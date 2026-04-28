"""Tests for SEPA price index fetcher."""
from datetime import date, timedelta

from agents.economia.tools.fetch_sepa import sepa_url_for_date, summarize_variations


def test_url_for_monday():
    url = sepa_url_for_date(date(2026, 4, 27))  # lunes
    assert "sepa_lunes.zip" in url
    assert url.startswith("https://datos.produccion.gob.ar")


def test_url_for_each_weekday():
    expected = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]
    monday = date(2026, 4, 27)
    for i, name in enumerate(expected):
        d = monday + timedelta(days=i)
        assert f"sepa_{name}.zip" in sepa_url_for_date(d)


def test_summarize_variations_returns_top_movers():
    rows = [
        {"productos_descripcion": "Pan lactal", "rubro": "Almacén", "var_pct": 5.2},
        {"productos_descripcion": "Aceite girasol", "rubro": "Almacén", "var_pct": -3.1},
        {"productos_descripcion": "Yerba", "rubro": "Almacén", "var_pct": 0.5},
        {"productos_descripcion": "Leche", "rubro": "Lácteos", "var_pct": 12.0},
    ]
    summary = summarize_variations(rows, top_n=2)

    assert len(summary["top_subas"]) == 2
    assert summary["top_subas"][0]["productos_descripcion"] == "Leche"
    assert summary["top_subas"][1]["productos_descripcion"] == "Pan lactal"
    assert len(summary["top_bajas"]) == 1
    assert summary["top_bajas"][0]["productos_descripcion"] == "Aceite girasol"
