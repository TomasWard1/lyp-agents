"""Match a CUIT against the Contabilium proveedor catalog.

Usage:
  python match_proveedor.py 30-71234567-8

Prints a JSON object to stdout with the match (or `encontrado=false`).
The catalog lives at proveedores_catalogo.json next to this script.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parent / "proveedores_catalogo.json"


def normalize_cuit(s: str) -> str:
    """Strip any non-digit so '30-71234567-8' and '30712345678' match."""
    return re.sub(r"\D", "", s)


def match(cuit: str) -> dict:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    target = normalize_cuit(cuit)
    for prov in catalog["proveedores"]:
        if normalize_cuit(prov["cuit"]) == target:
            return {
                "encontrado": True,
                "id_contabilium": prov["id"],
                "nombre": prov["razon_social"],
                "ultima_factura": prov["ultima_factura"],
            }
    return {"encontrado": False, "id_contabilium": "", "nombre": "", "ultima_factura": ""}


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: match_proveedor.py <cuit>", file=sys.stderr)
        return 1
    print(json.dumps(match(sys.argv[1]), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
