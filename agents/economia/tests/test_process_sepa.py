"""Tests for the SEPA variation processor (offline pieces).

The end-to-end download+process is tested via integration; here we cover
the pure functions: chain selection by size and DataFrame variation join.
"""
from agents.economia.tools.fetch_sepa import compute_variations, pick_small_chains


def test_pick_small_chains_returns_under_threshold():
    inner_files = [
        ("2026-04-21/sepa_1_comercio-sepa-13.zip", 16_575_329),
        ("2026-04-21/sepa_1_comercio-sepa-3.zip", 93_712),
        ("2026-04-21/sepa_1_comercio-sepa-4.zip", 8_389),
        ("2026-04-21/sepa_1_comercio-sepa-47.zip", 494_841),
        ("2026-04-21/sepa_2_comercio-sepa-2.zip", 19_920_078),
    ]
    picked = pick_small_chains(inner_files, max_count=3, max_size_mb=2)

    assert len(picked) == 3
    # Sorted ascending by size
    assert picked[0][1] < picked[1][1] < picked[2][1]
    # All under 2 MB
    for _, size in picked:
        assert size <= 2 * 1024 * 1024


def test_compute_variations_joins_and_returns_pct_change():
    today = [
        {"id_producto": "p1", "id_sucursal": "s1", "productos_descripcion": "Pan", "productos_precio_referencia": 110.0},
        {"id_producto": "p2", "id_sucursal": "s1", "productos_descripcion": "Leche", "productos_precio_referencia": 1500.0},
        {"id_producto": "p3", "id_sucursal": "s1", "productos_descripcion": "Yerba", "productos_precio_referencia": 2200.0},
    ]
    yesterday = [
        {"id_producto": "p1", "id_sucursal": "s1", "productos_precio_referencia": 100.0},
        {"id_producto": "p2", "id_sucursal": "s1", "productos_precio_referencia": 1300.0},
        {"id_producto": "p3", "id_sucursal": "s1", "productos_precio_referencia": 2200.0},
    ]
    rows = compute_variations(today, yesterday)

    assert len(rows) == 3
    by_desc = {r["productos_descripcion"]: r for r in rows}
    assert abs(by_desc["Pan"]["var_pct"] - 10.0) < 0.01
    assert abs(by_desc["Leche"]["var_pct"] - 15.38) < 0.05
    assert by_desc["Yerba"]["var_pct"] == 0.0


def test_compute_variations_drops_unmatched_products():
    today = [{"id_producto": "p1", "id_sucursal": "s1", "productos_descripcion": "Pan", "productos_precio_referencia": 110}]
    yesterday = [{"id_producto": "p9", "id_sucursal": "s1", "productos_precio_referencia": 90}]

    rows = compute_variations(today, yesterday)
    assert rows == []
