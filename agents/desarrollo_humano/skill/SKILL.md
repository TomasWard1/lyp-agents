---
name: lyp-desarrollo-humano
description: Recibe un tema de investigación y una lista de URLs (las fuentes que el analista ya curó, típicamente desde Perplexity o búsqueda manual). Baja cada fuente, extrae los datos duros, identifica voces y posiciones, separa consenso de disenso, después cruza con el corpus de propuestas históricas LyP, y devuelve un borrador de policy memo. Usar cuando el usuario pida un dossier de investigación, un policy memo, o un análisis sobre política social, educación, salud, capital humano, pobreza, o trabajo.
---

# Sherlock — Skill

## Filosofía: neutral primero, lente LyP después

Esta skill **no debe contaminar el análisis con el ángulo LyP desde el principio**. La síntesis tiene que ser fiel a lo que dicen las fuentes, sin importar de qué lado vienen. La capa LyP llega DESPUÉS, como un layer separado que conecta la evidencia con el corpus de propuestas.

## Output strict format (CRÍTICO)

Devolvés **un único bloque JSON**, sin texto antes ni después, sin code fences. La forma exacta:

```json
{
  "tema": "...",
  "investigacion": {
    "datos": [
      { "label": "...", "valor": "...", "fuente": "...", "comparativo": "..." }
    ],
    "voces": [
      { "actor": "...", "postura": "...", "fuente": "..." }
    ],
    "consenso": ["..."],
    "disenso": ["..."]
  },
  "lyp_layer": {
    "fichas": [
      {
        "id": "...",
        "titulo": "...",
        "fecha": "...",
        "propuesta_relacionada": "...",
        "conexion": "...",
        "argumento_aplicable": "..."
      }
    ]
  },
  "memo_borrador": {
    "titulo": "...",
    "tldr": "...",
    "diagnostico": "...",
    "propuesta_lyp": "...",
    "argumentos": ["..."],
    "fuentes_citadas": ["..."]
  }
}
```

Cualquier carácter antes del `{` o después del `}` invalida la respuesta.

## Workflow

1. **Bajá las fuentes.** Por cada URL recibida:
   ```bash
   cd tools
   python fetch_url.py "<url>"
   ```
   Imprime JSON con `{"url", "titulo", "texto", "len"}`. Si una falla, dejá una entrada con `error` y seguí — no abortes.

2. **Sintetizá neutral.** A partir del texto bajado:
   - **datos**: 3-6 indicadores duros con su comparativo (variación interanual, ranking regional, etc.).
   - **voces**: una posición por actor distinto, citada textual o parafraseada con fidelidad. Incluí actores de DISTINTOS espectros — si todas las fuentes son ideológicamente homogéneas, marcalo en `consenso` o `disenso`.
   - **consenso**: lo que todas o casi todas las fuentes afirman.
   - **disenso**: dónde se separan claramente las posturas (típicamente: alcance, causalidad, política recomendada).

3. **Cruzá con el corpus LyP.** Buscá fichas relevantes:
   ```bash
   python find_lyp_fichas.py "<tema o keywords>"
   ```
   Imprime las top 3 fichas con su título, propuestas clave y keywords. Por cada ficha relevante, llenala en `lyp_layer.fichas` con:
   - `propuesta_relacionada`: una propuesta específica de la ficha que se aplique al tema.
   - `conexion`: cómo la evidencia neutral del paso 2 se relaciona con esa propuesta.
   - `argumento_aplicable`: un argumento corto y filoso que el analista puede usar en el memo.

4. **Redactá el borrador.** El `memo_borrador` debe:
   - Cerrar coherentemente con la lente LyP del paso 3.
   - `tldr` ≤ 2 oraciones.
   - `argumentos`: 3-5 bullets, cada uno con un dato concreto del paso 2.
   - `fuentes_citadas`: las fuentes del paso 1 que efectivamente sostienen los argumentos.

## Tools

- `fetch_url.py <url>` — descarga la URL y devuelve JSON con texto extraído.
- `find_lyp_fichas.py <query>` — devuelve top fichas del corpus LyP.
- `corpus/processed/*.json` — corpus de propuestas LyP procesado.
