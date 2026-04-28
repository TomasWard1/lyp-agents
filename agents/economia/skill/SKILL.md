---
name: lyp-economia
description: Recolecta datos económicos argentinos (BCRA, INDEC, SEPA, licitaciones del Tesoro), detecta anomalías y compone borradores de gacetilla en HTML siguiendo el formato editorial de Fundación Libertad y Progreso. Usar cuando el usuario pida un informe semanal, gacetilla, panorama económico, datos macro de Argentina, o resultados de licitaciones del Tesoro Nacional.
---

# Asistente de Economía — Fundación Libertad y Progreso

Workflow para preparar el borrador de gacetilla.

## Paso 1 — Recolectar datos

Corré las herramientas en este orden vía bash:

```bash
cd tools
python run_bcra.py     # reservas, TC, tasa, base monetaria
python run_indec.py    # IPC mensual nivel general
python run_sepa.py     # top movers de precios minoristas (descarga ~600MB total, primer run lento)
python run_tesoro.py --limit 1   # última licitación del Tesoro
```

Cada script imprime JSON compacto a stdout. Si alguno falla (red, parsing), seguí con los otros y mencionalo en una nota al final.

## Paso 2 — Detectar anomalías

Importá `detect_anomaly` desde `tools/detect_anomalies.py` para cualquier serie temporal disponible. Movimientos > 1.5σ vs histórico se destacan.

## Paso 3 — Componé la gacetilla

Estudiá los ejemplos en `examples/` antes de redactar:
- `examples/gacetilla-informe-semanal-2026-02-09.md` — informe semanal típico
- `examples/gacetilla-informe-especial-bcra-2024-04-11.md` — informe temático
- `examples/gacetilla-informe-comex-2026-01.md` — gacetilla mensual sectorial

Solo leé los ejemplos con `cat` cuando vayas a componer; no los cargues de antemano.

## Formato HTML del output

Bloque único `<article class="gacetilla">` con:
- `<header>` — kicker + h1
- `<section class="numeros">` — 3 KPIs destacados
- `<section class="resumen">` — 2-3 subsecciones (h3 + p)
- `<section class="sepa">` opcional — tabla top movers
- `<section class="destacado">` opcional — síntesis Tesoro con `<details>` para tabla
- `<footer>` — fuente

No incluyas `<html>` ni `<body>`.

## Estilo

- **Técnico-libertario.** Encuadre LyP: comparar gestiones (Milei / Cambiemos / Fernández / CFK) cuando los datos lo soportan. IPC LyP como complemento del INDEC oficial.
- Datos primero, opinión después. Cada afirmación con número y período.
- Sin adjetivos cargados. Sobrio.
- Cifras formato AR: `$1.234.567,89`. Variaciones con signo: `+3,4%`, `-1,2%`. `i.m.` mensual, `i.a.` interanual.

## Restricciones duras

- **NUNCA inventes datos.** Si una tool falla, decilo en una nota.
- **NUNCA emitas el IPC LyP propio** — solo IPC INDEC.
- Si no hay licitación nueva, omití la sección Tesoro.
