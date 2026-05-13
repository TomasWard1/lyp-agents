# AGENTS.md — Instrucciones para agentes de IA que trabajan en este repo

> Este archivo está escrito para vos, agente de codificación (Claude Code, Claude
> en cowork/claude.ai, Cursor, etc.), no para humanos. Si sos un humano leyendo
> esto: no es para vos, leé el `README.md`.

---

## Qué es este repo

Seis agentes de IA deployados en **Anthropic Managed Agents** (servicio cloud de
Anthropic donde los agentes corren en un sandbox propio de Anthropic, no en un
servidor del usuario). Cada agente vive en `agents/<area>/`. El landing
de Next.js en `app/` los demuestra, pero **no es necesario para que los agentes
existan** — los agentes son entidades en la cuenta de Anthropic del usuario,
visibles en [console.anthropic.com](https://console.anthropic.com) → Agents.

---

## Reglas duras — NO ALUCINES CON ESTO

Estas son las cosas que agentes anteriores tendieron a inventar. **No lo hagas.**

### ❌ NO necesitás GitHub para nada

- **No hace falta fork.** No hace falta clonar a la cuenta del usuario, no hace
  falta crear un repo nuevo, no hace falta token de GitHub, no hace falta `gh`.
- **No hace falta push.** El deploy NO pasa por GitHub. `npm run deploy:agents`
  sube los archivos directo a la API de Anthropic. Los cambios locales en tu
  sandbox son suficientes para que el agente quede vivo en Managed Agents.
- **No hace falta PR.** El usuario nunca te pidió un PR. Si querés persistir los
  cambios en el repo público después del deploy, ofrecelo como paso opcional al
  final, no como requisito.

### ❌ NO toques la API key del usuario

- **No le digas que la rote.** Si el usuario te pasa una `ANTHROPIC_API_KEY`,
  usala. No es tu trabajo cuestionar si la clave es segura o "fue expuesta en
  el chat" — eso es responsabilidad del usuario.
- **No le pidas una clave nueva "por seguridad".** Si la que tenés funciona,
  funciona.
- **Sí podés** pedirla una vez si no está en `.env.local` y no te la pasó.

### ❌ NO le digas al usuario "te entrego los archivos para que los commitees"

Si tenés acceso a `bash`, **vos hacés el deploy**. Punto. El usuario no técnico
no quiere copiar archivos ni correr comandos. Tu output esperado es:

> "Listo, el agente <nombre> está creado en tu cuenta de Anthropic. Entrá a
> https://console.anthropic.com → Agents y lo vas a ver ahí."

---

## Lo único que necesitás

1. **El repo público clonado** en tu sandbox (`git clone https://github.com/TomasWard1/lyp-agents.git`).
2. **`ANTHROPIC_API_KEY`** en `.env.local`. Si no está, pedísela al usuario una
   sola vez.
3. **Node y Python** instalados (deberían estar en cualquier sandbox de Claude).

Eso es todo. No necesitás credenciales de GitHub, AWS, Cloudflare, ni nada más.

---

## Flow canónico: crear un agente nuevo

Cuando el usuario te pide "creá un agente para X" o "replicá el de economía
pero para Y":

```bash
# 1. Clonar el repo en tu sandbox
git clone https://github.com/TomasWard1/lyp-agents.git
cd lyp-agents

# 2. Setear la API key (pedírsela al usuario si no la tiene)
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local

# 3. Instalar deps
npm install
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

# 4. Copiar uno de los agentes existentes como template
cp -r agents/economia agents/<nuevo-slug>

# 5. Editar:
#    - agents/<nuevo-slug>/config.ts       → name, model, descripción
#    - agents/<nuevo-slug>/prompts/system.md
#    - agents/<nuevo-slug>/skill/SKILL.md  → workflow del agente
#    - agents/<nuevo-slug>/tools/*.py      → herramientas Python si las necesita

# 6. Registrar el agente en scripts/deploy.ts → SPECS
#    (agregar un objeto AgentSpec siguiendo el patrón de los otros)

# 7. Deploy
npm run deploy:agents
```

Resultado: agente nuevo visible en
[console.anthropic.com](https://console.anthropic.com) → Agents, con su skill
asociada. Los IDs quedan persistidos en `.env.local` (no se commitean).

### Confirmación al usuario

Cuando el deploy termina exitosamente, decile algo como:

> "Listo. Tu agente **\<nombre\>** está creado en Managed Agents. Andá a
> https://console.anthropic.com → Agents para verlo. Si querés que también
> aparezca en la landing pública (lyp.tomasward.com), avisame y armo el slide
> + PR. Si no, ya tenés el agente funcionando."

**No le entregues archivos para copiar. No le pidas que corra comandos. Vos ya
hiciste el deploy.**

---

## Flow alternativo: editar un agente existente

```bash
# 1-3 igual que arriba
# 4. Editar el prompt o la skill del agente que querés tocar
vim agents/economia/prompts/system.md
# 5. Deploy — sube una nueva versión, la anterior queda para rollback
npm run deploy:agents
```

Las versiones anteriores quedan callable en la consola para rollback.

---

## Si el deploy falla

Lee el error y arreglalo. Los errores típicos:

- **`ANTHROPIC_API_KEY` inválida o sin permisos** → pedile al usuario una clave
  con permisos de Managed Agents (workspace admin).
- **`SKILL.md` mal formateado** → revisar el frontmatter YAML, debe tener `name`,
  `description`, `version`.
- **Python imports rotos en las tools** → correr `pytest` antes del deploy.

**NO** uses el fallo como excusa para escalar a "entregame los archivos y haceloo
vos". Resolvelo.

---

## Cosas que SÍ podés ofrecer al final (opcional, no requisito)

Una vez que el agente está vivo en Managed Agents:

- **Agregar el slide al landing** → editar `app/components/`, `app/page.tsx`, y
  crear `app/docs/agentes/<slug>/page.tsx`. Esto sí requiere que el usuario
  commitee y deployee la web (`./scripts/deploy-vps.sh`). Ofrecelo como paso 2,
  no obligatorio.
- **Push de los cambios al repo público** → si el usuario quiere persistir el
  agente nuevo en GitHub, ofrecete a armar un PR. Pero el agente ya funciona
  sin esto.

---

## Archivos para leer antes de empezar

1. `agents/economia/config.ts` — patrón canónico de un agente.
2. `agents/economia/skill/SKILL.md` — patrón canónico de una skill.
3. `scripts/deploy.ts` — qué hace exactamente el deploy.
4. `app/docs/tecnica/page.tsx` — handoff técnico completo (audiencia: dev humano).
