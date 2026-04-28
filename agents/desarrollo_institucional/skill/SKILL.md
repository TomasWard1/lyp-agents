---
name: lyp-desarrollo-institucional
description: Investiga un potencial donante (persona, empresa o fundación) priorizando fuentes de confianza pre-aprobadas (Atlas Network, Templeton, La Nación, Forbes Argentina, Infobae, Cronista, LinkedIn, X), y devuelve una ficha ejecutiva con score de match con LyP, banderas, y approach sugerido. Usar cuando el equipo pida investigar un prospect, calificar a un potencial donante, o pedir una ficha para CRM.
---

# Desarrollo Institucional — Skill

## Filosofía: trusted-first

El agente **no sale a googlear desde cero**. Primero consulta el set de fuentes de confianza definido en `tools/trusted_sources.json` — son las que el equipo de DI considera relevantes y bien curadas para perfilar prospects en Argentina. Sólo si esas fuentes no aportan suficientes señales, recién ahí abre la búsqueda web general.

## Output strict format (CRÍTICO)

Devolvés **un único bloque JSON**, sin texto antes ni después, sin code fences. La forma exacta:

```json
{
  "target": {
    "nombre": "...",
    "tipo": "persona" | "empresa" | "fundacion",
    "rol": "...",
    "ubicacion": "..."
  },
  "score": 0-100,
  "score_breakdown": {
    "ideologia": { "points": N, "of": 35, "evidencias": ["..."] },
    "capacidad": { "points": N, "of": 25, "evidencias": ["..."] },
    "precedente": { "points": N, "of": 20, "evidencias": ["..."] },
    "red": { "points": N, "of": 10, "evidencias": ["..."] },
    "acceso": { "points": N, "of": 10, "evidencias": ["..."] }
  },
  "senales": [
    { "fuente": "La Nación", "url": "...", "snippet": "...", "dim": "ideologia | capacidad | precedente | red | acceso", "weight": 0.0-1.0 }
  ],
  "banderas": [
    { "color": "amarilla" | "roja", "texto": "..." }
  ],
  "approach": {
    "estrategia": "cold_email" | "intro_calida" | "evento" | "nutrir_largo_plazo",
    "razon": "...",
    "primer_paso": "..."
  },
  "fuentes_consultadas": ["..."],
  "fuentes_no_aportaron": ["..."]
}
```

## Workflow

1. **Cargá las fuentes de confianza:**
   ```bash
   cd tools
   cat trusted_sources.json
   ```

2. **Por cada fuente preferente**, hacé una búsqueda site-restricted o entrá a la URL base y buscá el nombre del target. Usá:
   ```bash
   python fetch_url.py "<url>"
   ```
   El agente decide qué subpaths abrir basándose en lo que encuentra (perfil de Forbes, artículo de La Nación, posteo en X, etc.).

3. **Recopilá señales** durante la navegación. Cada señal es un dict:
   - `fuente`: nombre de la fuente (Forbes, La Nación…)
   - `url`: URL específica donde se encontró
   - `snippet`: 1-2 oraciones que la sostienen
   - `dim`: una de las 5 dimensiones (ideologia, capacidad, precedente, red, acceso)
   - `weight`: 0.0-1.0 según la fuerza de la evidencia

4. **Si las preferentes no aportaron suficiente** (regla: <8 señales totales, o <2 dimensiones cubiertas), abrí búsqueda web general y agregá lo que encuentres a `fuentes_no_aportaron` para auditabilidad.

5. **Calculá el score:**
   ```bash
   echo '{"signals": [...]}' | python score_donor.py
   ```
   Te devuelve el score total y el breakdown por dimensión. Pegalo en el JSON final.

6. **Decidí approach** según el score y las banderas:
   - **score ≥ 75 + sin banderas rojas** → `intro_calida` (buscar conexión vía Atlas Network o evento)
   - **score 60-74** → `evento` (invitarlo a un evento LyP antes de pedir)
   - **score 40-59** → `nutrir_largo_plazo` (mantener en radar, contenido)
   - **score <40 OR bandera roja** → no priorizar; documentar razón

7. **Banderas:**
   - **Amarillas**: vínculos con sectores regulados (riesgo de conflicto), reside en exterior (menos engagement local), no tiene precedentes de donación documentados.
   - **Rojas**: donaciones recientes a fundaciones rivales, declaraciones públicas anti-mercado, conflicto de interés directo con LyP.

## Tools

- `trusted_sources.json` — fuentes preferentes con razón de uso de cada una.
- `fetch_url.py <url>` — descarga la URL y devuelve JSON con texto extraído.
- `score_donor.py` — recibe lista de señales por stdin y devuelve score + breakdown.
