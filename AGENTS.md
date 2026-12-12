# AGENTS.md — notas operativas

- Shell: Windows PowerShell (sin `&&` ni heredoc). Respuestas al usuario en español.
- Verificación: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run check:pins`, `npm run check:env`, `npm run build`. E2E (local, contra sandbox): `npm run test:e2e`.
- `ampx` (sandbox y pipeline-deploy) requiere **Node 20** (Node ≥22.18 rompe la resolución de módulos). Sandbox: `npx ampx sandbox --once --profile tbellodev` con Node 20 primero en el PATH.
- **Dependencias nuevas:** versión exacta (`--save-exact`, publicada hace ≥7 días). No usar `npm install` normal sobre el `node_modules` local: corrompe las entradas *bundled* del lockfile (zod 3.24.2 / `@opentelemetry/core`). Usar `npm install --package-lock-only --save-exact <pkg@ver>` y validar copiando `package.json` + `package-lock.json` a un directorio temporal con `npm ci --dry-run --ignore-scripts`.
- Ramas `main`/`develop` protegidas (ruleset): todo cambio va por rama feature → PR → CI verde → merge.
