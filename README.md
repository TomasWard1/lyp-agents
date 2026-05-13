# LyP Agents

Entregable del workshop para **Fundación Libertad y Progreso**. Seis agentes de IA (uno por área) corriendo sobre **Anthropic Managed Agents**, presentados como una landing interactiva que recorre cada flujo con demos en vivo.

**Live:** https://lyp.tomasward.com

## Las seis áreas

| Área | Modelo | Qué hace el agente |
|------|--------|---------------------|
| Economía | Opus 4.7 | Arma la gacetilla diaria de coyuntura (BCRA, INDEC, SEPA, Tesoro) |
| Políticas Públicas | Opus 4.7 | Recupera y sintetiza papers del corpus propio para responder consultas |
| Comunicación | Sonnet 4.6 | Genera piezas de comunicación a partir de un brief |
| Desarrollo Humano | Sonnet 4.6 | Asiste consultas sobre el corpus de formación |
| Desarrollo Institucional | Sonnet 4.6 | Apoya tareas de relacionamiento institucional |
| Administración | Haiku 4.5 | Asiste tareas administrativas de bajo costo / alta frecuencia |

Los 6 están deployados y smoke-tested. Cada uno sigue el mismo patrón canónico: `config.ts` + `prompts/system.md` + `skill/SKILL.md` + `tools/` (Python).

## 🤖 Si sos un agente de IA (Claude Code, cowork, Cursor) leyendo este repo

**Leé [`AGENTS.md`](AGENTS.md) primero.** Tiene las reglas duras para que no
alucines con cosas que agentes anteriores se inventaron. TL;DR:

- **NO necesitás GitHub.** No fork, no push, no PR, no token de GH. El deploy es
  API-only contra Anthropic.
- **NO cuestiones la `ANTHROPIC_API_KEY` que te pasa el usuario.** No le pidas
  que la rote. Usala.
- **SÍ tenés bash y podés deployar vos.** Cuando el usuario te dice "creá un
  agente", el resultado esperado es el agente vivo en
  [console.anthropic.com](https://console.anthropic.com) → Agents, no un zip de
  archivos para que el usuario copie a mano.

Flow corto: `git clone` el repo público → `ANTHROPIC_API_KEY` en `.env.local` →
copiar `agents/economia/` como template → editar → `npm run deploy:agents` →
confirmarle al usuario el link a la consola.

Detalle completo y anti-patterns en [`AGENTS.md`](AGENTS.md).

## 📚 Documentación (humanos)

Para un dev humano que va a mantener el código, el handoff técnico completo
está en [`app/docs/tecnica/page.tsx`](app/docs/tecnica/page.tsx). Después leé
`agents/economia/config.ts` y `agents/economia/skill/SKILL.md` para entender
el patrón canónico.

La documentación de usuario vive como rutas de la propia landing en `/docs`:

| Doc | Audiencia | Ruta |
|-----|-----------|------|
| Guía ejecutiva | Dirección de la Fundación | [`/docs/ejecutiva`](app/docs/ejecutiva/page.tsx) |
| Mejores prácticas | Todo el equipo | [`/docs/mejores-practicas`](app/docs/mejores-practicas/page.tsx) |
| Guía técnica | Dev / agente de codificación | [`/docs/tecnica`](app/docs/tecnica/page.tsx) |
| 6 guías por agente | Equipo del área | [`/docs/agentes/<slug>`](app/docs/agentes/) |

Cada guía es visualizable en la web y descargable como PDF (botón "Descargar PDF" arriba a la derecha).

## Quickstart

```bash
# Python tools (data fetchers / scrapers / corpus retrieval)
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest                       # tests de las tools de cada agente

# Next.js landing
npm install
npm run dev                  # http://localhost:3050

# Sin ANTHROPIC_API_KEY las slides muestran el cached_demo.json
# de cada agente. Para correr los agentes reales:

cp .env.example .env.local   # pegá tu ANTHROPIC_API_KEY
npm run deploy:agents        # crea env + 6 agentes en tu cuenta de Anthropic
```

## Deploy

Producción corre en VPS detrás de `lyp.tomasward.com`. Detalles en [`DEPLOY.md`](DEPLOY.md). Para actualizar:

```bash
./scripts/deploy-vps.sh
```

## Arquitectura

```
┌────────────────────┐       ┌──────────────────────────────┐
│  Next.js landing   │ POST  │  /api/agents/<area>/run      │
│  (este repo)       │──────▶│  - abre Anthropic session    │
│                    │  SSE  │  - proxea eventos como SSE   │
│  <Area>Slide.tsx   │◀──────│                              │
└────────────────────┘       └────────────┬─────────────────┘
                                          │ Managed Agents API
                                          ▼
                              ┌──────────────────────────────┐
                              │  Anthropic Managed Agents    │
                              │  (cloud sandbox por sesión)  │
                              │                              │
                              │  El agente corre Python por  │
                              │  bash: fetchers, scrapers,   │
                              │  retrieval sobre corpus, etc.│
                              │                              │
                              │  Después compone la salida   │
                              │  usando few-shots del repo.  │
                              └──────────────────────────────┘
```

Cada área tiene su endpoint en `app/api/agents/<area>/run` y su slide en `app/components/<Area>Slide.tsx`. El `Deck.tsx` orquesta el recorrido.

## Layout del repo

```
agents/
  economia/                   # gacetilla diaria de coyuntura
  politicas_publicas/         # retrieval sobre corpus de papers
  comunicacion/               # piezas de comunicación
  desarrollo_humano/          # asistente sobre corpus de formación
  desarrollo_institucional/   # relacionamiento institucional
  administracion/             # tareas admin de baja complejidad

  <area>/
    config.ts                 # definición del agente (modelo + system + tools)
    prompts/
      system.md               # system prompt con @import de few-shots
      examples/               # ejemplos reales en markdown
    skill/
      SKILL.md                # contrato de la skill que el agente expone
    tools/                    # Python — fetchers, scrapers, retrieval, etc.
    corpus/                   # (solo PP y DH) documentos del área
    cached_demo.json          # snapshot pre-grabado para la slide
    tests/                    # pytest

environments/
  lyp-prod.ts                 # config compartida del cloud sandbox
scripts/
  deploy.ts                   # upserts del env + 6 agentes en Anthropic
  deploy-vps.sh               # deploy de la landing al VPS
  capture-run*.ts             # captura runs reales para cached_demo.json
  smoke.ts                    # smoke test de los 6 agentes
app/                          # Next.js (landing + SSE proxy + docs)
  api/agents/<area>/run/      # un endpoint por área
  components/                 # un slide por área + Deck + StatusReel
  docs/                       # guías navegables (ejecutiva, técnica, etc.)
```

## Cómo extender un agente

Tres niveles, según comodidad técnica:

1. **No-code (UI):** `console.anthropic.com` → Agents → editás el system prompt
   sobre el agente existente → Save. Crea una nueva versión automáticamente.
2. **Editar prompts en el repo:** tocás `agents/<area>/prompts/system.md`,
   commiteás, corrés `npm run deploy:agents`. El script hace upsert de una
   nueva versión bajo tu cuenta; las versiones viejas quedan callables para rollback.
3. **Agregar fuente de datos / tool nueva:** dropeás un módulo Python en
   `agents/<area>/tools/`, lo exponés como un `run_*.py` CLI, y referenciás
   el comando en el system prompt. Re-deploy.

Para sumar un **área nueva** completa: copiá la estructura de `agents/economia/`
como template, agregá el agente al array de `scripts/deploy.ts`, creá la ruta
`app/api/agents/<area>/run/route.ts` y el componente `<Area>Slide.tsx`,
y sumalo al `Deck.tsx`.

## Modelo de costo

- Tokens del modelo: tarifa estándar de la API de Anthropic.
- Runtime de sesión: **$0.08 / hora**, facturado en milisegundos, solo mientras
  la sesión está `running` (idle es gratis).
- Web search (cuando el agente lo usa): **$10 / 1k calls**.

Un run típico de Economía son ~30 s de sesión + algunos miles de tokens — menos
de $0.05 por gacetilla. Agentes con Haiku/Sonnet escalan aún más barato.
