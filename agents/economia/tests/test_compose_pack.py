"""Tests for the gacetilla data pack composer."""
from agents.economia.tools.compose_pack import build_gacetilla_pack


def test_pack_aggregates_all_sources():
    pack = build_gacetilla_pack(
        bcra={"reservas_internacionales_musd": {"valor": 46130.0, "fecha": "2026-04-23"}},
        indec={"ipc": {"ultimo_valor": 11077.06, "var_mensual_pct": 3.38, "ultimo_periodo": "2026-03-01"}},
        sepa={"top_subas": [{"productos_descripcion": "Leche", "var_pct": 12.0}]},
        tesoro=[{"fecha_publicacion": "2026-04-15", "tipo": "resultado",
                 "totales_pesos_dl": {"ve_adjudicado_millones": 9920308}}],
    )

    assert pack["bcra"]["reservas_internacionales_musd"]["valor"] == 46130.0
    assert pack["indec"]["ipc"]["var_mensual_pct"] == 3.38
    assert pack["sepa"]["top_subas"][0]["productos_descripcion"] == "Leche"
    assert pack["tesoro"][0]["totales_pesos_dl"]["ve_adjudicado_millones"] == 9920308


def test_pack_includes_generated_at_timestamp():
    pack = build_gacetilla_pack(bcra={}, indec={}, sepa={}, tesoro=[])

    assert "generated_at" in pack
    assert pack["generated_at"].startswith("20")  # ISO date


def test_pack_picks_top_kpis_by_relevance():
    pack = build_gacetilla_pack(
        bcra={"reservas_internacionales_musd": {"valor": 46130.0, "fecha": "2026-04-23"}},
        indec={"ipc": {"ultimo_valor": 11077.06, "var_mensual_pct": 3.38, "ultimo_periodo": "2026-03-01"}},
        sepa={},
        tesoro=[],
    )

    # Each KPI is a 3-element struct: indicator, value (with unit + period), source
    assert "kpis_destacados" in pack
    assert len(pack["kpis_destacados"]) >= 2
    sample = pack["kpis_destacados"][0]
    assert "indicador" in sample
    assert "valor_display" in sample
    assert "periodo" in sample
