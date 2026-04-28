"""BCRA Monetary Statistics API client and parsers.

API: https://api.bcra.gob.ar/estadisticas/v4.0/Monetarias
"""
from typing import Optional

import urllib3
import requests

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

BASE = "https://api.bcra.gob.ar/estadisticas/v4.0/Monetarias"

# Curated subset for the gacetilla. idVariable -> normalized key.
CURATED = {
    1: "reservas_internacionales_musd",
    4: "tipo_cambio_minorista_ars",
    5: "tipo_cambio_mayorista_ars",
    6: "tasa_politica_monetaria_tna",
    15: "base_monetaria_mn",
    27: "inflacion_mensual",
    28: "inflacion_interanual",
}


def fetch_principales() -> dict:
    """Fetch the live BCRA principales endpoint."""
    return requests.get(BASE, verify=False, timeout=15).json()


def fetch_history(id_variable: int, desde: str, hasta: str) -> dict:
    """Fetch the history of one variable. Dates ISO."""
    return requests.get(f"{BASE}/{id_variable}", params={"desde": desde, "hasta": hasta},
                        verify=False, timeout=15).json()


def extract_principal(data: dict, id_variable: int) -> Optional[dict]:
    """Find a single variable by id in the principales response."""
    for r in data.get("results", []):
        if r.get("idVariable") == id_variable:
            return r
    return None


def summarize_principales(data: dict) -> dict:
    """Return a curated summary keyed by normalized names."""
    out: dict = {}
    for var_id, key in CURATED.items():
        v = extract_principal(data, var_id)
        if not v:
            continue
        out[key] = {
            "descripcion": v["descripcion"],
            "valor": v["ultValorInformado"],
            "fecha": v["ultFechaInformada"],
            "unidad": v.get("unidadExpresion", ""),
        }
    return out


def parse_history(data: dict) -> list[dict]:
    """Parse a history response into a list of dated values with pct_change."""
    results = data.get("results", [])
    if not results:
        return []
    detalle = results[0].get("detalle", [])
    series = sorted(
        ({"fecha": d["fecha"], "valor": d["valor"]} for d in detalle),
        key=lambda x: x["fecha"],
        reverse=True,
    )
    for i, point in enumerate(series):
        if i + 1 < len(series):
            prev = series[i + 1]["valor"]
            if prev:
                point["pct_change"] = round((point["valor"] - prev) / prev * 100, 3)
            else:
                point["pct_change"] = None
        else:
            point["pct_change"] = None
    return series
