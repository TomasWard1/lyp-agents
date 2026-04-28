"""INDEC / datos.gob.ar series API client.

API: https://apis.datos.gob.ar/series/api/series
Catalog of series: https://datos.gob.ar/series
"""
import requests

BASE = "https://apis.datos.gob.ar/series/api/series"

# Curated series IDs for the gacetilla
SERIES = {
    "ipc_nivel_general": "148.3_INIVELNAL_DICI_M_26",
}


def fetch_series(serie_id: str, limit: int = 12) -> dict:
    """Fetch the latest N points of a series (descending by date)."""
    return requests.get(
        BASE,
        params={"ids": serie_id, "limit": limit, "sort": "desc", "format": "json"},
        timeout=15,
    ).json()


def parse_series_response(data: dict) -> list[dict]:
    """Convert datos.gob.ar response shape into a flat list of dated points."""
    rows = data.get("data", [])
    metas = data.get("meta", [])
    serie_id = ""
    for m in metas:
        if "field" in m and "id" in m["field"]:
            serie_id = m["field"]["id"]
            break
    return [
        {"fecha": row[0], "valor": row[1], "serie_id": serie_id}
        for row in rows
        if len(row) >= 2 and row[1] is not None
    ]


def summarize_ipc(data: dict) -> dict:
    """Summarize IPC response: latest value + monthly variation."""
    points = parse_series_response(data)
    if not points:
        return {}
    latest = points[0]
    out = {
        "ultimo_valor": latest["valor"],
        "ultimo_periodo": latest["fecha"],
        "var_mensual_pct": None,
    }
    if len(points) >= 2:
        prev = points[1]["valor"]
        if prev:
            out["var_mensual_pct"] = round((latest["valor"] - prev) / prev * 100, 2)
    return out
