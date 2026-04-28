"""SEPA (Sistema Electrónico de Publicidad de Precios Argentinos) downloader and summarizer.

The dataset publishes daily as 7 ZIPs (one per day-of-week, rolling weekly window).
Each ZIP contains CSVs from participating retail chains with product prices by store.

The processing logic is taken from the script Julián Neufled shared
(`sources/sepa.py`) — wrapped here as a tool the agent can call.
"""
import time
from datetime import date
from typing import Optional

import requests

# Day-of-week (Mon=0) -> stable resource URL on datos.produccion.gob.ar
_DAY_URLS = {
    0: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/0a9069a9-06e8-4f98-874d-da5578693290/download/sepa_lunes.zip",
    1: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/9dc06241-cc83-44f4-8e25-c9b1636b8bc8/download/sepa_martes.zip",
    2: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/1e92cd42-4f94-4071-a165-62c4cb2ce23c/download/sepa_miercoles.zip",
    3: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/d076720f-a7f0-4af8-b1d6-1b99d5a90c14/download/sepa_jueves.zip",
    4: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/91bc072a-4726-44a1-85ec-4a8467aad27e/download/sepa_viernes.zip",
    5: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/b3c3da5d-213d-41e7-8d74-f23fda0a3c30/download/sepa_sabado.zip",
    6: "https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource/f8e75128-515a-436e-bf8d-5c63a62f2005/download/sepa_domingo.zip",
}


def sepa_url_for_date(d: date) -> str:
    """Return the stable ZIP URL for the day-of-week of `d`."""
    return _DAY_URLS[d.weekday()]


def download_sepa(d: date, dest_dir: str) -> str:
    """Download the SEPA ZIP for the given date into dest_dir. Return file path.

    Caches: skips download if a valid file already exists for this weekday.
    """
    import os
    os.makedirs(dest_dir, exist_ok=True)
    out_path = os.path.join(dest_dir, f"sepa_{['lun','mar','mie','jue','vie','sab','dom'][d.weekday()]}.zip")
    # Cache: skip if file is recent enough (less than 12h old).
    if os.path.exists(out_path):
        age_h = (time.time() - os.path.getmtime(out_path)) / 3600
        if age_h < 12:
            return out_path
    url = sepa_url_for_date(d)
    r = requests.get(url, timeout=180, stream=True)
    r.raise_for_status()
    with open(out_path, "wb") as f:
        for chunk in r.iter_content(chunk_size=256 * 1024):
            f.write(chunk)
    return out_path


def _read_chain_productos(outer_zip_path: str, max_chains: int = 1, max_size_mb: int = 2) -> list[dict]:
    """Open the outer ZIP, pick smallest chains, extract productos.csv from each, return rows."""
    import csv
    import io
    import zipfile

    rows: list[dict] = []
    with zipfile.ZipFile(outer_zip_path) as outer:
        inner_files = [(i.filename, i.file_size) for i in outer.infolist() if i.filename.endswith(".zip")]
        picked = pick_small_chains(inner_files, max_count=max_chains, max_size_mb=max_size_mb)
        for inner_name, _ in picked:
            with outer.open(inner_name) as inner_io:
                data = inner_io.read()
            with zipfile.ZipFile(io.BytesIO(data)) as inner:
                productos_name = next((n for n in inner.namelist() if n.endswith("productos.csv")), None)
                if not productos_name:
                    continue
                with inner.open(productos_name) as f:
                    text = f.read().decode("utf-8-sig", errors="ignore")
                reader = csv.DictReader(io.StringIO(text), delimiter="|")
                for row in reader:
                    if not row.get("productos_precio_referencia"):
                        continue
                    try:
                        price = float(row["productos_precio_referencia"])
                    except (TypeError, ValueError):
                        continue
                    if price <= 0:
                        continue
                    rows.append({
                        "id_producto": row.get("id_producto", ""),
                        "id_sucursal": row.get("id_sucursal", ""),
                        "productos_descripcion": row.get("productos_descripcion", "").strip(),
                        "productos_precio_referencia": price,
                    })
    return rows


def process_sepa_variations(today: date, yesterday: date, cache_dir: str = "/tmp/lyp-sepa-cache",
                            max_chains: int = 1, top_n: int = 5) -> dict:
    """Full pipeline: download two days, extract, compare, return top movers."""
    if today == yesterday:
        raise ValueError("today and yesterday must differ")
    today_zip = download_sepa(today, cache_dir)
    yesterday_zip = download_sepa(yesterday, cache_dir)
    today_rows = _read_chain_productos(today_zip, max_chains=max_chains)
    yesterday_rows = _read_chain_productos(yesterday_zip, max_chains=max_chains)
    if not today_rows or not yesterday_rows:
        return {
            "top_subas": [], "top_bajas": [], "productos_comparados": 0,
            "fechas": {"hoy": today.isoformat(), "ayer": yesterday.isoformat()},
            "warning": "no_chain_data",
        }
    variations = compute_variations(today_rows, yesterday_rows)
    summary = summarize_variations(variations, top_n=top_n)
    summary["productos_comparados"] = len(variations)
    summary["fechas"] = {"hoy": today.isoformat(), "ayer": yesterday.isoformat()}
    return summary


def summarize_variations(rows: list[dict], top_n: int = 5) -> dict:
    """Given product variation rows (with 'var_pct'), return top movers up and down."""
    sorted_rows = sorted(rows, key=lambda r: r.get("var_pct", 0), reverse=True)
    top_subas = [r for r in sorted_rows if r.get("var_pct", 0) > 0][:top_n]
    top_bajas = sorted([r for r in rows if r.get("var_pct", 0) < 0],
                       key=lambda r: r.get("var_pct", 0))[:top_n]
    return {"top_subas": top_subas, "top_bajas": top_bajas}


def pick_small_chains(inner_files: list[tuple[str, int]], max_count: int, max_size_mb: int,
                      min_size_kb: int = 5) -> list[tuple[str, int]]:
    """Choose the N smallest inner ZIPs in [min_size_kb, max_size_mb]. Skips metadata-only ZIPs."""
    threshold_max = max_size_mb * 1024 * 1024
    threshold_min = min_size_kb * 1024
    eligible = [(name, size) for name, size in inner_files if threshold_min <= size <= threshold_max]
    return sorted(eligible, key=lambda x: x[1])[:max_count]


def compute_variations(today_rows: list[dict], yesterday_rows: list[dict]) -> list[dict]:
    """Join today vs yesterday by (id_producto, id_sucursal) and compute pct change in price."""
    yesterday_by_key = {
        (r["id_producto"], r["id_sucursal"]): r["productos_precio_referencia"]
        for r in yesterday_rows
    }
    out = []
    for r in today_rows:
        key = (r["id_producto"], r["id_sucursal"])
        prev = yesterday_by_key.get(key)
        if prev is None or prev == 0:
            continue
        var_pct = round((float(r["productos_precio_referencia"]) - float(prev)) / float(prev) * 100, 2)
        out.append({
            "id_producto": r["id_producto"],
            "id_sucursal": r["id_sucursal"],
            "productos_descripcion": r.get("productos_descripcion", ""),
            "precio_hoy": float(r["productos_precio_referencia"]),
            "precio_ayer": float(prev),
            "var_pct": var_pct,
        })
    return out
