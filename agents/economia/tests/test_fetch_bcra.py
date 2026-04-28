"""Tests for the BCRA monetary data fetcher."""
import json
from pathlib import Path

import pytest

from agents.economia.tools.fetch_bcra import (
    extract_principal,
    parse_history,
    summarize_principales,
)

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def principales() -> dict:
    return json.loads((FIXTURES / "bcra_principales.json").read_text())


@pytest.fixture
def reservas_history() -> dict:
    return json.loads((FIXTURES / "bcra_reservas_history.json").read_text())


def test_extract_principal_finds_reservas(principales):
    res = extract_principal(principales, id_variable=1)

    assert res["idVariable"] == 1
    assert "Reservas" in res["descripcion"]
    assert res["ultValorInformado"] == 46130.0


def test_extract_principal_returns_none_for_unknown(principales):
    assert extract_principal(principales, id_variable=99999) is None


def test_summarize_principales_returns_curated_set(principales):
    summary = summarize_principales(principales)

    assert "reservas_internacionales_musd" in summary
    assert summary["reservas_internacionales_musd"]["valor"] == 46130.0
    assert summary["reservas_internacionales_musd"]["fecha"] == "2026-04-23"
    assert "tipo_cambio_minorista_ars" in summary


def test_parse_history_extracts_dated_series(reservas_history):
    series = parse_history(reservas_history)

    assert len(series) >= 10
    assert series[0]["fecha"] == "2026-04-23"
    assert series[0]["valor"] == 46130.0
    # Sorted descending by date
    assert series[0]["fecha"] > series[-1]["fecha"]


def test_parse_history_includes_pct_change(reservas_history):
    series = parse_history(reservas_history)

    # First record vs second: (46130 - 45843) / 45843 ≈ 0.626%
    assert series[0]["pct_change"] is not None
    assert abs(series[0]["pct_change"] - 0.626) < 0.05
    # Last record has no previous, so pct_change is None
    assert series[-1]["pct_change"] is None
