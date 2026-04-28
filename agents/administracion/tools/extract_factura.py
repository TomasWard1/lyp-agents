"""Real-deal extraction: pass the demo PDF to Claude with vision, get back
structured fields + classification + decision, write to cached_demo.json.

The /api/agents/administracion/run route replays this captured output over
~10s for the workshop demo, but the JSON it serves comes from a real model
call — we don't fake the extraction.

Usage:
  .venv/bin/python -m agents.administracion.tools.extract_factura

Env: ANTHROPIC_API_KEY required.
"""
from __future__ import annotations

import base64
import json
import os
import re
import sys
from pathlib import Path

import anthropic

REPO_ROOT = Path(__file__).resolve().parents[3]
PDF_PATH = REPO_ROOT / "public" / "factura-demo.pdf"
CACHE_PATH = REPO_ROOT / "agents" / "administracion" / "cached_demo.json"

# Hand-fed to the model so it can match the proveedor without hitting a real
# Contabilium API. In a deployed agent this would be a tool call; for the
# demo we just inline a small directory.
PROVEEDORES_CONTABILIUM = [
    {"id": "PROV-00214", "razon_social": "La Imprenta Nueva S.R.L.", "cuit": "30-71234567-8", "ultima_factura": "12/02/2026"},
    {"id": "PROV-00187", "razon_social": "Catering del Plata S.A.", "cuit": "30-70988234-1", "ultima_factura": "08/03/2026"},
    {"id": "PROV-00302", "razon_social": "Iguazú Travel S.R.L.", "cuit": "30-71455678-9", "ultima_factura": "21/01/2026"},
]

CATEGORIAS = [
    "Imprenta y publicaciones",
    "Catering y eventos",
    "Viajes y viáticos",
    "Servicios profesionales",
    "Gastos generales",
    "Tecnología y software",
]

CENTROS_COSTO = [
    "Departamento de Investigación",
    "Departamento de Comunicación",
    "Administración general",
    "Eventos institucionales",
]

SYSTEM = """Sos un asistente de administración para Fundación Libertad y Progreso.
Recibís una factura argentina en PDF. Tenés que:

1) Extraer todos los campos relevantes del comprobante: tipo (Factura A/B/C, Recibo, Nota de Crédito), punto de venta, número, fecha, CAE, vencimiento del CAE; emisor (razón social, CUIT, domicilio, condición frente al IVA, ingresos brutos); receptor (razón social, CUIT, condición); ítems (cantidad, descripción, precio unitario, subtotal); totales (subtotal, IVA, total).

2) Clasificar: elegir UNA categoría de gasto de la lista provista, UN centro de costo de la lista provista, y verificar si el emisor coincide con un proveedor existente comparando por CUIT (matcheo exacto).

3) Estimar tu confianza (0-100) por cada campo crítico: tipo, cae, fecha, emisor_cuit, totales, items, categoria, centro_costo, proveedor_match.

4) Decidir: si la confianza promedio supera 90 y los campos críticos (CAE, CUIT, totales) están sobre 95, la acción es "carga_automatica" sin revisión. Si no, "revision_humana" con el motivo.

Devolvé JSON exactamente con esta forma, sin texto extra, sin code fences:

{
  "comprobante": {"tipo": "...", "punto_venta": "...", "numero": "...", "fecha": "DD/MM/AAAA", "cae": "...", "cae_vencimiento": "DD/MM/AAAA"},
  "emisor": {"razon_social": "...", "cuit": "...", "domicilio": "...", "condicion_iva": "...", "ingresos_brutos": "..."},
  "receptor": {"razon_social": "...", "cuit": "...", "condicion_iva": "...", "domicilio": "..."},
  "items": [{"cantidad": N, "descripcion": "...", "precio_unitario": N, "subtotal": N}],
  "totales": {"subtotal": N, "iva_21": N, "total": N, "moneda": "ARS"},
  "confianza": {"tipo": N, "cae": N, "fecha": N, "emisor_cuit": N, "totales": N, "items": N, "categoria": N, "centro_costo": N, "proveedor_match": N},
  "clasificacion": {
    "categoria_gasto": "...",
    "centro_costo": "...",
    "proveedor_match": {"encontrado": true/false, "id_contabilium": "...", "nombre": "...", "ultima_factura": "..."},
    "razon": "Una explicación breve de por qué elegiste esa categoría/centro y cómo conectó al proveedor."
  },
  "decision": {"accion": "carga_automatica" | "revision_humana", "razon": "...", "requiere_revision": false | true}
}
"""


def _user_prompt() -> str:
    return f"""Acá va la factura. Extrayé, clasificá y decidí.

Catálogo de proveedores en Contabilium (matcheo por CUIT exacto):
{json.dumps(PROVEEDORES_CONTABILIUM, ensure_ascii=False, indent=2)}

Categorías de gasto disponibles:
{json.dumps(CATEGORIAS, ensure_ascii=False)}

Centros de costo:
{json.dumps(CENTROS_COSTO, ensure_ascii=False)}

Si el proveedor NO está en el catálogo, devolvé proveedor_match.encontrado=false con id_contabilium="" y nombre = razón social del emisor. Si está, completá los campos del catálogo."""


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    # Brace-balanced fallback
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        depth = 0
        start = -1
        for i, ch in enumerate(text):
            if ch == "{":
                if depth == 0:
                    start = i
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0 and start >= 0:
                    return json.loads(text[start:i + 1])
        raise


def main() -> int:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print("ANTHROPIC_API_KEY no seteada", file=sys.stderr)
        return 1
    if not PDF_PATH.exists():
        print(f"falta {PDF_PATH} — generala primero con generate_demo_factura.py", file=sys.stderr)
        return 1

    pdf_b64 = base64.standard_b64encode(PDF_PATH.read_bytes()).decode("ascii")

    client = anthropic.Anthropic()
    print("→ llamando a claude-haiku-4-5 con la factura…", file=sys.stderr)
    resp = client.messages.create(
        model="claude-haiku-4-5",
        max_tokens=4096,
        system=SYSTEM,
        messages=[{
            "role": "user",
            "content": [
                {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64}},
                {"type": "text", "text": _user_prompt()},
            ],
        }],
    )
    raw = "".join(b.text for b in resp.content if b.type == "text")
    parsed = _extract_json(raw)

    CACHE_PATH.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✓ wrote {CACHE_PATH} ({CACHE_PATH.stat().st_size} bytes)", file=sys.stderr)
    print(f"  acción: {parsed.get('decision', {}).get('accion')}", file=sys.stderr)
    print(f"  proveedor: {parsed.get('clasificacion', {}).get('proveedor_match', {}).get('id_contabilium', '?')}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
