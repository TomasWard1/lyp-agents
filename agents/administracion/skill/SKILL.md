---
name: lyp-administracion
description: Extrae campos de facturas argentinas (Factura A/B/C, recibo, nota de crédito), clasifica categoría de gasto y centro de costo, matchea proveedor contra el catálogo de Contabilium por CUIT, y decide si la carga puede ser automática. Usar cuando el usuario pase una factura PDF, pida cargar un comprobante, o pregunte por la categorización contable de un gasto.
---

# Comprobante Hell — Skill

## Output strict format (CRÍTICO)

Devolvés **un único bloque JSON**, sin texto antes ni después, sin code fences. La forma exacta:

```json
{
  "comprobante": {
    "tipo": "Factura A",
    "punto_venta": "0001",
    "numero": "00012345",
    "fecha": "DD/MM/AAAA",
    "cae": "...",
    "cae_vencimiento": "DD/MM/AAAA"
  },
  "emisor": {
    "razon_social": "...",
    "cuit": "30-XXXXXXXX-X",
    "domicilio": "...",
    "condicion_iva": "...",
    "ingresos_brutos": "..."
  },
  "receptor": {
    "razon_social": "...",
    "cuit": "...",
    "condicion_iva": "...",
    "domicilio": "..."
  },
  "items": [
    { "cantidad": N, "descripcion": "...", "precio_unitario": N, "subtotal": N }
  ],
  "totales": {
    "subtotal": N,
    "iva_21": N,
    "total": N,
    "moneda": "ARS"
  },
  "confianza": {
    "tipo": 0-100, "cae": 0-100, "fecha": 0-100, "emisor_cuit": 0-100,
    "totales": 0-100, "items": 0-100, "categoria": 0-100,
    "centro_costo": 0-100, "proveedor_match": 0-100
  },
  "clasificacion": {
    "categoria_gasto": "...",
    "centro_costo": "...",
    "proveedor_match": {
      "encontrado": true | false,
      "id_contabilium": "PROV-NNNNN" | "",
      "nombre": "...",
      "ultima_factura": "DD/MM/AAAA" | ""
    },
    "razon": "Una explicación breve, máximo 2 oraciones."
  },
  "decision": {
    "accion": "carga_automatica" | "revision_humana",
    "razon": "...",
    "requiere_revision": false | true
  }
}
```

Cualquier carácter antes del `{` o después del `}` invalida la respuesta.

## Workflow

1. **Leé el PDF visualmente.** Sos Claude, tenés capacidad nativa de visión: extraé directamente del comprobante todos los campos del header (tipo, punto de venta, número, fecha, CAE, vencimiento), del emisor (razón social, CUIT, domicilio, condición IVA, IIBB), del receptor, los ítems, y los totales. Si no hay PDF adjunto, asumí que está en `tools/factura-demo.pdf` (incluido en la skill como ejemplo).

2. **Matcheá el proveedor por CUIT.** Corré:
   ```bash
   cd tools
   python match_proveedor.py <CUIT_DEL_EMISOR>
   ```
   Devuelve JSON con `{"encontrado": ..., "id_contabilium": ..., "nombre": ..., "ultima_factura": ...}`.

3. **Clasificá la categoría y el centro de costo.** Elegí UNA opción de cada lista (definidas en `tools/proveedores_catalogo.json`):
   - Categorías: Imprenta y publicaciones, Catering y eventos, Viajes y viáticos, Servicios profesionales, Gastos generales, Tecnología y software.
   - Centros de costo: Departamento de Investigación, Departamento de Comunicación, Administración general, Eventos institucionales.

4. **Estimá la confianza** por campo (0-100). Críticos: CAE, CUIT del emisor, totales, fecha. Si el proveedor no matcheó por CUIT exacto, `proveedor_match=0`. Si los totales no cierran (subtotal+IVA ≠ total), `totales` debe bajar a <85.

5. **Decidí.** Regla:
   - Si `confianza.cae ≥ 95` AND `confianza.emisor_cuit ≥ 95` AND `confianza.totales ≥ 95` AND promedio general ≥ 90 → `accion="carga_automatica"`, `requiere_revision=false`.
   - En cualquier otro caso → `accion="revision_humana"`, `requiere_revision=true`, y describí en `razon` qué campo bajó la confianza.

## Tools

- `match_proveedor.py <cuit>` — devuelve JSON del match contra el catálogo.
- `proveedores_catalogo.json` — catálogo de proveedores existentes en Contabilium (matcheo exacto por CUIT).
- `factura-demo.pdf` — comprobante de ejemplo para tests.
