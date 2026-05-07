import { DocPage } from "../DocPage";

export const metadata = { title: "Guía técnica — Asistentes LyP" };

export default function Tecnica() {
  return (
    <DocPage crumb="Guía técnica" title="Handoff técnico" filename="LyP-asistentes-guia-tecnica">
      <p className="kicker">Handoff técnico</p>
      <h1>Guía técnica</h1>
      <p className="subtitle">
        Para un desarrollador o un asistente de programación con IA que tenga que mantener, deployar o extender
        este proyecto. Asume comodidad con Node, Python y línea de comandos.
      </p>

      <h2>Setup local</h2>
      <pre><code>{`git clone https://github.com/TomasWard1/lyp-agents.git
cd lyp-agents

# Python tools
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest                       # corre los tests de las tools

# Next.js landing
npm install
cp .env.example .env.local   # pegar ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3050`}</code></pre>

      <h2>Variables de entorno</h2>
      <p>El archivo <code>.env.local</code> necesita:</p>
      <ul>
        <li><code>ANTHROPIC_API_KEY</code> — clave API de la cuenta de Anthropic de la Fundación.</li>
        <li>IDs de cada agente y entorno (las completa <code>npm run deploy:agents</code> al primer deploy y se persisten).</li>
      </ul>

      <h2>Arquitectura</h2>
      <p>
        Cada agente vive en <code>agents/&lt;area&gt;/</code> con la misma estructura:
      </p>
      <pre><code>{`agents/<area>/
  config.ts           # modelo + system prompt + skill ref
  prompts/system.md   # prompt corto, delega a la skill
  skill/SKILL.md      # workflow detallado, output JSON estricto
  tools/              # Python que corre en el sandbox de Anthropic
  cached_demo.json    # output capturado, lo replaya el slide
  recording.json      # solo Economía: stream completo de un run real`}</code></pre>
      <p>El frontend Next.js corre en <code>app/</code>. La landing en <code>app/page.tsx</code> compone los seis slides desde <code>app/components/</code>.</p>

      <h2>Tres modos de ejecución por agente</h2>
      <ol>
        <li><strong>Live en Managed Agents</strong> — el agente real corre en un sandbox de Anthropic. Tarda entre 30 segundos y varios minutos según la tarea.</li>
        <li><strong>Cached replay</strong> — el slide lee <code>cached_demo.json</code> y emite eventos SSE espaciados ~10–12s para que el timing de la demo sea predecible.</li>
        <li><strong>Recording replay</strong> (solo Economía) — replay del stream original con sus eventos de tool_use visibles, para mostrar el "behind the scenes" del agente.</li>
      </ol>

      <h2>Publicar a Managed Agents</h2>
      <pre><code>{`npm run deploy:agents`}</code></pre>
      <p>
        Comando idempotente. Por cada agente registrado en <code>scripts/deploy.ts</code> &gt;{" "}
        <code>SPECS</code> hace lo siguiente, en orden:
      </p>
      <ol>
        <li><strong>Bundle de la skill:</strong> arma un ZIP con <code>SKILL.md</code>, las tools de Python listadas en <code>toolFiles</code>, y los <code>extraDirs</code> (corpus, ejemplos, fixtures).</li>
        <li><strong>Upsert de la skill:</strong> si <code>display_title</code> ya existe en{" "}
          <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>{" "}
          sube una <em>nueva versión</em>. Si no existe, la crea. Beta header: <code>skills-2025-10-02</code>.
        </li>
        <li><strong>Upsert del environment:</strong> usa <code>environments/lyp-prod.ts</code> (network policy, secretos, etc.). Solo se crea la primera vez.</li>
        <li><strong>Upsert del agent:</strong> referencia la skill con <code>version: "latest"</code>. Si el agente ya existe, sube una nueva versión; las anteriores quedan callable para rollback. Beta header: <code>managed-agents-2026-04-01</code>.</li>
        <li><strong>Persistencia:</strong> escribe <code>LYP_*_AGENT_ID</code>, <code>SKILL_*_ID</code> y <code>LYP_ENVIRONMENT_ID</code> al <code>.env.local</code>.</li>
      </ol>
      <p>
        Para verificar en consola: ir a{" "}
        <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>{" "}
        &gt; Agents — debería aparecer cada uno con su versión actual y la skill linkeada.
      </p>
      <div className="callout warn">
        <strong>Antes de deployar.</strong> Correr <code>pytest</code> y validar el JSON de output
        de la skill — si el contrato de output rompe, los slides fallan en producción.
      </div>

      <h2>Flujo de test</h2>
      <p>El proyecto tiene tres niveles de testing, de barato a caro:</p>
      <h3>1. Unit tests de tools (Python)</h3>
      <pre><code>{`pytest                                    # todos
pytest agents/economia/tests/             # solo un agente
pytest -k fetch_bcra                      # un test específico`}</code></pre>
      <p>
        Las tools son funciones puras con I/O encapsulado. Los fixtures viven en{" "}
        <code>agents/&lt;area&gt;/tests/fixtures/</code> — son capturas reales de las APIs
        externas. Si BCRA, INDEC o Boletín Oficial cambian su formato, los fixtures fallan;
        recapturar antes de commitear.
      </p>
      <h3>2. Frontend tests (vitest)</h3>
      <pre><code>{`npm test                                  # corre vitest en watch
npm test -- --run                         # corrida única para CI`}</code></pre>
      <p>Tests de los componentes de slides, parsing del cached_demo, y los API routes que sirven SSE.</p>

      <h3>3. Smoke test live contra Managed Agents</h3>
      <p>
        Después de <code>deploy:agents</code>, el smoke test abre una sesión real, manda un prompt
        y consume el stream para confirmar que el agente picks up la skill y emite eventos:
      </p>
      <pre><code>{`# patrón general
npx tsx scripts/smoke.ts <AGENT_ENV_VAR> "<prompt>"

# ejemplos por agente
npx tsx scripts/smoke.ts LYP_ECONOMIA_AGENT_ID "Generá la gacetilla de hoy"
npx tsx scripts/smoke.ts LYP_POLITICAS_PUBLICAS_AGENT_ID "Monitoreá el Boletín Oficial de hoy"
npx tsx scripts/smoke.ts LYP_ADMINISTRACION_AGENT_ID "Procesá tools/factura-demo.pdf"
npx tsx scripts/smoke.ts LYP_DESARROLLO_HUMANO_AGENT_ID "Resumí https://example.com/paper"
npx tsx scripts/smoke.ts LYP_DESARROLLO_INSTITUCIONAL_AGENT_ID "Investigá Fundación X"
npx tsx scripts/smoke.ts LYP_COMUNICACION_AGENT_ID "Barrido de medios para hoy"`}</code></pre>
      <p>
        El smoke imprime <code>tool_use</code> events en vivo y el primer mensaje del agente.
        Termina cuando recibe <code>session.idle</code> o a los 90 segundos. <strong>Cuesta tokens
        reales</strong> — usar después de cambios de prompt/skill, no en cada commit.
      </p>

      <h3>4. Test del slide en local</h3>
      <pre><code>{`npm run dev                               # http://localhost:3050
# probar el slide del agente modificado, alternar entre live / cached_demo / recording`}</code></pre>
      <p>
        Si el agente live falla (404 stream, timeout, error de skill), los slides caen
        automáticamente al <code>cached_demo.json</code>. Útil para demos sin red, riesgoso si
        oculta un bug — siempre confirmar con smoke test que el live responde antes del taller.
      </p>

      <h2>Rollback</h2>
      <p>
        Cada deploy crea una nueva versión. Para volver atrás sin redeployar el código viejo:
        ir a <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">console.anthropic.com</a> &gt;
        Agents &gt; (agente) &gt; Versions, y promover una versión anterior a <em>active</em>. La
        skill linkeada con <code>version: "latest"</code> usa siempre la última, así que para
        rollback completo hay que promover también una versión anterior de la skill.
      </p>

      <h2>Refrescar el cached_demo de un agente</h2>
      <table>
        <thead><tr><th>Agente</th><th>Comando</th><th>Tiempo</th></tr></thead>
        <tbody>
          <tr><td>Economía</td><td><code>npm run capture:economia</code></td><td>~3 min (live capture)</td></tr>
          <tr><td>Políticas Públicas</td><td><code>npm run cache:pp</code></td><td>~60 s (tools locales)</td></tr>
          <tr><td>Administración</td><td><code>python -m agents.administracion.tools.extract_factura</code></td><td>~5 s (vision call)</td></tr>
          <tr><td>DH / DI / Comunicación</td><td><code>npx tsx scripts/capture-run-com.ts</code> (etc.)</td><td>variable, hand-curated</td></tr>
        </tbody>
      </table>

      <h2>Sumar un agente nuevo (séptimo+)</h2>
      <ol>
        <li>Copiar la estructura <code>agents/&lt;area&gt;/</code> de uno existente. Económica es el ejemplo más completo.</li>
        <li>Editar <code>config.ts</code> con el nombre, modelo y reference a la skill.</li>
        <li>Reescribir <code>prompts/system.md</code> y <code>skill/SKILL.md</code> para la tarea nueva.</li>
        <li>Crear las tools en <code>tools/</code> con sus tests en <code>tests/</code>.</li>
        <li>Registrar el agente en <code>scripts/deploy.ts</code> dentro de <code>SPECS</code>.</li>
        <li>Crear el componente del slide en <code>app/components/</code>.</li>
        <li>Sumar el slide a <code>app/page.tsx</code>.</li>
        <li>Crear la guía de usuario en <code>app/docs/agentes/&lt;slug&gt;/page.tsx</code>.</li>
        <li>Sumar la entrada al sidebar en <code>app/docs/layout.tsx</code> y al índice en <code>app/docs/page.tsx</code>.</li>
        <li><code>npm run deploy:agents</code>.</li>
      </ol>

      <h2>Integraciones mockeadas (pendientes para producción)</h2>
      <ul>
        <li><strong>Administración:</strong> <code>match_proveedor.py</code> matchea contra un JSON local. Para producción reemplazar por la API real de Contabilium. El botón "Asentar en Contabilium" del slide es mock (loading → success).</li>
        <li><strong>Desarrollo Institucional:</strong> el botón "Cargar a Salesforce" es mock. Para producción integrar con la API REST de Salesforce con OAuth.</li>
        <li><strong>Desarrollo Humano:</strong> hoy el agente recibe URLs pegadas. Para producción se podría integrar con la API de Perplexity o un buscador.</li>
        <li><strong>Comunicación:</strong> hoy escanea homes de medios. Para escala — RSS feeds, Google News API, o el servicio "Ejes de Comunicación" que LyP ya paga.</li>
      </ul>

      <h2>Gotchas conocidos</h2>
      <ul>
        <li><strong>Beta headers de Anthropic:</strong> <code>managed-agents-2026-04-01</code> para sessions. <code>fetch_bora.py</code> tiene fallback a <code>unverified context</code> si el header cambia.</li>
        <li><strong>PDFs grandes:</strong> &gt;100 páginas no entran en una sola vision call. <code>process_corpus.py</code> los chunkea por capítulos.</li>
        <li><strong>Stream 404 intermitente:</strong> el endpoint <code>/sessions/&#123;id&#125;/stream</code> a veces devuelve 404. Los slides toleran esto cayendo a cached replay.</li>
        <li><strong>Slashes en títulos de 1Password</strong> rompen el path parsing de <code>op://</code>. Si guardás credenciales, accedé por UUID no por path.</li>
      </ul>

      <h2>Costos y monitoreo</h2>
      <p>
        Anthropic Console &gt; Analytics &gt; Cost muestra desglose por modelo y por workspace.
        Exportable a CSV (<code>Export</code> arriba a la derecha). Para alertas: configurar
        <code> spend limits</code> a nivel cuenta.
      </p>

      <h2>Archivos para leer en orden</h2>
      <ol>
        <li><code>README.md</code> — quickstart</li>
        <li><code>agents/economia/config.ts</code> + <code>agents/economia/skill/SKILL.md</code> — patrón canónico</li>
        <li><code>scripts/deploy.ts</code> — cómo se publica al cloud de Anthropic</li>
        <li><code>app/api/agents/economia/run/route.ts</code> — cómo el slide habla con el agente live</li>
        <li><code>app/api/agents/politicas-publicas/run/route.ts</code> — patrón replay-only</li>
      </ol>
    </DocPage>
  );
}
