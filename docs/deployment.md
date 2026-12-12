# TalentoCircular — deployment.md (v0)

> Registro de ambientes, ramas, variables y procedimiento de despliegue.
> Cualquier recurso creado **manualmente** se documenta aquí con su motivo (RT-04.2).

## Ambientes

| Ambiente | Rama | Origen | Backend |
|---|---|---|---|
| Sandbox personal | — | `npx ampx sandbox` por desarrollador | aislado por desarrollador |
| Staging | `develop` | Amplify Hosting conectado a GitHub | `ampx pipeline-deploy` por rama |
| Producción | `main` | se crea en E8 (TC-035) | — |

- Región: `us-east-2` (ADR-012). Cuenta: `416338380795` (perfil `tbellodev`).
- `amplify_outputs.json` se genera en cada ambiente (`ampx pipeline-deploy` lo
  produce en el build de backend) y **no** se versiona.

## Variables públicas (AT-3)

Solo identificadores — la lista blanca la vigila `scripts/check-public-env.mjs`:

`NEXT_PUBLIC_APP_URL` · `NEXT_PUBLIC_REGION` · `NEXT_PUBLIC_USER_POOL_ID` ·
`NEXT_PUBLIC_USER_POOL_CLIENT_ID` · `NEXT_PUBLIC_APPSYNC_URL` · `NEXT_PUBLIC_S3_BUCKET_NAME`

Las variables reales de la API/identidad viven en `amplify_outputs.json`
(generado). Agregar una `NEXT_PUBLIC_*` nueva requiere actualizar la lista
blanca y un ADR.

## Procedimiento de despliegue

1. PR a `develop` → CI verde (`npm ci`, lint, typecheck, test, check:pins, check:env) → merge.
2. Amplify Hosting construye la rama `develop` según `amplify.yml`: backend
   (`ampx pipeline-deploy`) y luego frontend (`next build`).
3. Staging queda en `https://<branch>.<app-id>.amplifyapp.com` por HTTPS.

## Recursos manuales creados

| Recurso | Motivo | Fecha |
|---|---|---|
| App de Amplify Hosting + conexión a GitHub | La consola/CLI gestiona la autorización OAuth del repo | 2026-12-11 |

## Sandbox por desarrollador

```bash
npx ampx sandbox --profile tbellodev
# genera amplify_outputs.json local; los datos no se comparten entre devs
```
