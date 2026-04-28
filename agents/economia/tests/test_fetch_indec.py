"""Tests for the INDEC / Series Tiempo (datos.gob.ar) fetcher."""
import json
from pathlib import Path

import pytest

from agents.economia.tools.fetch_indec import (
    parse_series_response,
    summarize_ipc,
)

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def ipc_response() -> dict:
    return json.loads((FIXTURES / "indec_ipc.json").read_text())


def test_parse_returns_dated_points(ipc_response):
    points = parse_series_response(ipc_response)

    assert len(points) == 6
    # Sorted desc
    assert points[0]["fecha"] == "2026-03-01"
    assert points[0]["valor"] == 11077.0608


def test_parse_returns_metadata(ipc_response):
    points = parse_series_response(ipc_response)

    # Each point includes the series id
    assert points[0]["serie_id"] == "148.3_INIVELNAL_DICI_M_26"


def test_summarize_ipc_returns_var_mensual(ipc_response):
    summary = summarize_ipc(ipc_response)

    assert summary["ultimo_valor"] == 11077.0608
    assert summary["ultimo_periodo"] == "2026-03-01"
    # mensual: (11077.06 - 10714.62) / 10714.62 ≈ 3.38
    assert abs(summary["var_mensual_pct"] - 3.38) < 0.05
