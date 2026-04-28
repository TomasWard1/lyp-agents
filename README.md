# LyP Agents

Workshop deliverable for **Fundación Libertad y Progreso**. Six AI agents (one per department) running on **Anthropic Managed Agents**, presented as an interactive landing page that walks the audience through each flow with live demos.

## Status

Agent 1 — **Economía** is implemented end-to-end. The remaining five (Políticas Públicas, Desarrollo Humano, Desarrollo Institucional, Administración, Comunicación) follow the same scaffolding pattern.

## Quickstart

```bash
# Python tools (data fetchers / scrapers)
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest                       # 27 tests across all economía tools

# Next.js landing
npm install
npm run dev                  # http://localhost:3050

# Without ANTHROPIC_API_KEY, the slide runs the Python tools locally
# and renders a static fallback gacetilla. Real agent demo requires deploy:

cp .env.example .env.local   # paste your ANTHROPIC_API_KEY
npm run deploy:agents        # creates env + agents in your Anthropic account
```

## Architecture

```
┌────────────────────┐       ┌──────────────────────────────┐
│  Next.js landing   │ POST  │  /api/agents/economia/run    │
│  (this repo)       │──────▶│  - opens Anthropic session   │
│                    │  SSE  │  - proxies events as SSE     │
│  EconomiaSlide.tsx │◀──────│                               │
└────────────────────┘       └────────────┬─────────────────┘
                                          │ Managed Agents API
                                          ▼
                              ┌──────────────────────────────┐
                              │  Anthropic Managed Agents    │
                              │  (cloud sandbox per session) │
                              │                              │
                              │  Agent calls bash:           │
                              │   python -m run_bcra         │
                              │   python -m run_indec        │
                              │   python -m run_sepa         │
                              │   python -m run_tesoro       │
                              │                              │
                              │  Then composes HTML gacetilla│
                              │  using few-shot examples.    │
                              └──────────────────────────────┘
```

## Repository layout

```
agents/
  economia/
    config.ts                 # agent definition (model + system + tools)
    prompts/
      system.md               # system prompt with @import few-shots
      examples/               # the 3 real gacetillas as markdown
    tools/                    # Python — data fetchers + scrapers
      fetch_bcra.py           # BCRA principales API (v4)
      fetch_indec.py          # datos.gob.ar series (IPC, etc)
      fetch_sepa.py           # SEPA daily ZIP URL builder
      scrape_tesoro.py        # Mecon licitaciones HTML → JSON
      detect_anomalies.py     # σ-distance check
      compose_pack.py         # combine all sources
      run_bcra.py             # CLI wrapper agent invokes via bash
      run_indec.py
      run_sepa.py
      run_tesoro.py
    tests/                    # pytest — 27 passing
      fixtures/               # real captured HTML + JSON samples
environments/
  lyp-prod.ts                 # shared cloud sandbox config
scripts/
  deploy.ts                   # upserts env + agents in Anthropic
app/                          # Next.js (landing + SSE proxy)
```

## How the client extends an agent

Three levels of intervention, depending on technical comfort:

1. **No-code (UI):** Open `console.anthropic.com` → Agents → edit system prompt
   on the existing agent → Save. Creates a new version automatically.
2. **Edit prompts in the repo:** modify `agents/<area>/prompts/system.md`,
   commit, run `npm run deploy:agents`. The deploy script upserts a new agent
   version under your account; old versions remain callable for rollback.
3. **Add a new data source / tool:** drop a Python module in
   `agents/<area>/tools/`, expose it as a `run_*.py` CLI, and reference the
   command in the system prompt. Re-deploy.

## Cost model

- Model tokens: standard Anthropic API rates.
- Session runtime: **$0.08 / hour**, billed in milliseconds, only while the
  session is `running` (idle is free).
- Web search (when the agent uses it): **$10 / 1k calls**.

A typical Economía gacetilla run is ~30 s of session time + a few thousand
tokens — under $0.05 per draft.
