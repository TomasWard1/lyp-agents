---
name: lyp-comunicacion
description: Recopila menciones de Fundación Libertad y Progreso y de sus voceros (Etchebarne, Solanet, Abram, Fernández) en medios argentinos web, deduplica entradas, clasifica por tono (alineado / neutral / crítico / ataque al adversario) y por tema, estima alcance. Devuelve un dashboard estructurado con feed + agregaciones. Usar cuando el usuario pida monitoreo de prensa, clipping diario, menciones de LyP, o panorama de cobertura mediática.
---

# Comunicación — Red de Menciones

## Output strict format (CRÍTICO)

Devolvés **un único bloque JSON**, sin texto antes ni después, sin code fences. La forma exacta:

```json
{
  "fecha": "AAAA-MM-DD",
  "mentions": [
    {
      "id": "string-corto",
      "fecha": "AAAA-MM-DD",
      "hora": "HH:MM",
      "medio": "La Nación",
      "url": "https://...",
      "titular": "...",
      "vocero": "Agustín Etchebarne" | null,
      "tema": "politica fiscal | desregulacion | reforma estatal | ...",
      "snippet": "1-2 oraciones extraídas del artículo donde aparece la mención.",
      "tono": "alineado" | "neutral" | "critico" | "ataque_adversario",
      "tono_razon": "1 oración explicando por qué ese tono.",
      "alcance_estimado": N
    }
  ],
  "agregaciones": {
    "total": N,
    "por_tono": { "alineado": N, "neutral": N, "critico": N, "ataque_adversario": N },
    "por_vocero": { "...": N },
    "por_medio": { "...": N },
    "alcance_total_estimado": N
  },
  "duplicados_descartados": N
}
```

Cualquier carácter antes del `{` o después del `}` invalida la respuesta.

## Workflow

1. **Cargá medios y voceros:**
   ```bash
   cd tools
   cat medios_argentinos.json
   ```

2. **Por cada medio**, buscá el sitio de la home (o su buscador interno) menciones del día/semana que cubran:
   - El nombre "Libertad y Progreso" o "LyP" o "Fundación Libertad y Progreso"
   - Cualquier vocero del listado (nombre y apellido completos)
   ```bash
   python fetch_url.py "<url-del-medio>"
   ```
   Recorré los titulares y bajadas. Si encontrás match, abrí la nota completa con `fetch_url.py` para extraer el snippet.

3. **Por cada mención** llená la estructura de `mentions` con:
   - **vocero**: el nombre exacto del listado, o null si la mención es a la fundación sin vocero individual.
   - **tema**: usá los temas del listado de voceros como guía (`politica fiscal`, `desregulacion`, `reforma estatal`, `politica monetaria`, `dolarizacion`, `tipo de cambio`, `macroeconomia`, `deuda`, `empleo publico`, `gasto`).
   - **tono**: clasificá según cómo el medio enmarca la mención:
     - `alineado` — el medio cita aprobando o reproduce el argumento sin contraste.
     - `neutral` — cita con balance, fact-checking, o sin tomar postura.
     - `critico` — el medio o un tercero citado en la nota cuestiona la posición LyP.
     - `ataque_adversario` — un tercero (no LyP) ataca a LyP o a sus voceros, o LyP ataca a otro think tank o figura.
   - **alcance_estimado**: usá el `alcance_estimado` del medio en `medios_argentinos.json` (representa lectores únicos diarios estimados).

4. **Deduplicá y agregá:**
   ```bash
   echo '{"mentions": [...]}' | python dedupe_classify.py
   ```
   Devuelve el JSON final con `mentions` deduplicadas, `agregaciones`, y `duplicados_descartados`.

## Tools

- `medios_argentinos.json` — listado de medios web argentinos relevantes con alcance estimado, y voceros LyP con sus áreas.
- `fetch_url.py <url>` — descarga URL y devuelve texto limpio.
- `dedupe_classify.py` — recibe lista de mentions por stdin, deduplica por (vocero × medio × snippet) y calcula agregaciones.
