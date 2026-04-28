---
name: lyp-politicas-publicas
description: Compara normativas argentinas nuevas (Boletín Oficial) contra el corpus de propuestas históricas de Fundación Libertad y Progreso. Detecta coincidencias y diferencias, devuelve fichas estructuradas. Usar cuando el usuario pida comparar leyes/decretos con propuestas LyP, monitor BORA, alineación legislativa, impacto LyP en políticas públicas.
---

# Comparador Normativo — LyP

## Output strict format (CRÍTICO)

Devolvés **un único bloque JSON**, sin texto antes ni después, sin code fences. La forma exacta:

```json
{
  "fecha": "2026-04-28",
  "total": 6,
  "con_match": 3,
  "alto": 1,
  "parcial": 1,
  "contextual": 1,
  "cards": [
    {
      "tipo": "Decreto",
      "numero": "286/2026",
      "organismo": "MINISTERIO DE ECONOMÍA",
      "fecha": "2026-04-27",
      "sumario": "Designaciones",
      "url": "https://www.boletinoficial.gob.ar/...",
      "nivel": "alto" | "parcial" | "contextual" | "ninguno",
      "score": 0-100,
      "razon": "1-2 oraciones de qué encontró",
      "matches": [
        {
          "ficha_id": "...",
          "ficha_titulo": "...",
          "ficha_fecha": "...",
          "nivel": "...",
          "score": ...,
          "razon": "...",
          "coincidencias": ["..."],
          "diferencias": ["..."]
        }
      ]
    }
  ]
}
```

Cualquier carácter antes del `{` o después del `}` invalida la respuesta.

## Workflow

1. Corré la pipeline completa vía bash:
   ```bash
   cd tools
   python run_pp.py --demo --top-k 3
   ```
   El flag `--demo` selecciona un set curado de 6 decretos/resoluciones reales
   de 2024 que tocan los temas centrales del corpus LyP (reforma del Estado,
   desregulación, obras sociales, modernización administrativa). Esto garantiza
   que el output tenga matches sustantivos en lugar de decretos administrativos
   rutinarios. Para correr contra la edición de hoy, dropear el flag.
   Imprime JSON compacto con la estructura de arriba ya armada.

2. **Devolvé exactamente ese JSON.** No reproceses, no agregues análisis, no resumas.

## Por qué este flujo

R2 del cuestionario (analista normativa) dijo textualmente: *"comparando una ley que había salido con las propuestas de la fundación y no encontré coincidencias"*. Este agente reemplaza esa búsqueda manual: cada decreto/ley/resolución del día se compara contra el corpus histórico de propuestas LyP, y se devuelve nivel + score + razón.

Tres usos derivados de la misma data:
- Comunicación de validación ("esto coincide con lo que veníamos diciendo")
- Material para reuniones con legisladores
- Métrica mensual de impacto LyP

## Restricciones

- **NUNCA** inventes coincidencias. Si una norma no matchea el corpus, devuelve `nivel="ninguno"`, `matches=[]`.
- **NO interpretes ideológicamente.** El score y la razón vienen del LLM-as-judge en `match_corpus.py`, no los reescribas.
- Si una norma falla al hidratarse (`fetch_error`), incluila igual en `cards` con `matches=[]`.
