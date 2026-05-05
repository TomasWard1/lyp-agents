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
      <pre><code>{`git clone <repo>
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

      <h2>Deploy de cambios</h2>
      <pre><code>{`npm run deploy:agents`}</code></pre>
      <p>
        Es idempotente: upserta el environment y los seis agentes. Si modificás
        <code> agents/&lt;area&gt;/config.ts</code> o <code>prompts/system.md</code>, este comando crea
        una nueva versión del agente en la consola; las versiones anteriores quedan callable para
        rollback.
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

      <h2>Tests</h2>
      <pre><code>{`pytest                       # tests Python (tools)
npm test                     # tests vitest (frontend)`}</code></pre>
      <p>Los tests de tools usan fixtures reales capturadas en <code>agents/&lt;area&gt;/tests/fixtures/</code>. Si una API externa cambia, los fixtures fallan; recapturar antes de commitear.</p>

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
