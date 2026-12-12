# ADR-001 · Fijar Next.js 15.5.x exacto

- **Estado:** Aceptado (spike verificado el 2026-12-11)
- **Origen:** Documento fuente §13.4, punto 2 (RT-01)

## Decisión

Usar **Next.js 15.5.29 exacto** (último parche 15.5.x publicado al 2026-12-11),
sin `^` ni `~`, con lockfile versionado. No migrar a Next.js 16 sin ADR y suite
de compatibilidad completa.

## Verificación del spike (RT-01.3)

| Comprobación | Resultado |
|---|---|
| Último 15.5.x en npm | `15.5.29` |
| `@aws-amplify/adapter-nextjs` | `1.8.1` — peer `next >=13.5.0 <17.0.0`, `aws-amplify ^6.21` |
| `aws-amplify` | `6.22.2` |
| `@aws-amplify/backend` / `backend-cli` | `1.25.1` / `1.10.1` |
| `next build` (Turbopack) | ✔ pasa; `/estado` renderiza `ƒ (Dynamic)` SSR |
| `tsc --noEmit`, ESLint, Vitest | ✔ |
| `createServerRunner` + `fetchAuthSession` en servidor | Configurado en `src/lib/amplify/server.ts`; validación end-to-end pendiente del sandbox (TC-002.3) |
| Cliente Data en servidor | `generateServerClientUsingCookies` configurado; se valida con el sandbox |

## Notas

- La documentación del adaptador recomienda Next 16.2+, pero la especificación
  mantiene 15.5.x (rango permitido ≥ 15.5.15). La migración a 16 se evalúa tras
  el MVP.
- En Next 15.5.x el *middleware* debe usar **runtime edge**; el runtime Node en
  middleware requiere 16.2+ (TC-013).
- Guardarraíles activos: `npm run check:pins` falla con rangos `^`/`~` en `next`
  y ante versiones < 15.5.15 o ≥ 16; Dependabot ignora *bumps* mayor/menor de
  `next` y `typescript`.
