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
- App de Amplify Hosting: `talentocircular` · appId `d365m1ru45ipp0` ·
  plataforma `WEB_COMPUTE` (SSR).
- URL de staging: `https://develop.d365m1ru45ipp0.amplifyapp.com`
  (el subdominio `*.amplifyapp.com` no admite nombre propio; el dominio final
  se configura en E8).
- `amplify_outputs.json` se genera en cada ambiente (`ampx pipeline-deploy` lo
  produce en el build de backend) y **no** se versiona.
- **Pendiente OP-16:** el correo de Cognito sigue en el remitente por defecto
  (sin SES) por decisión del usuario; configurar identidad SES en staging.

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
   (`ampx pipeline-deploy`, Node 20 fijado por `nvm`) y luego frontend
   (`next build`, Node 22).
3. Staging queda en `https://develop.d365m1ru45ipp0.amplifyapp.com` por HTTPS.

### Notas operativas (lecciones del primer deploy)

- La conexión a GitHub usa el **Amplify GitHub App** (`repositoryCloneMethod: TOKEN`).
  Requisitos: PAT fine-grained pasado a `create-app --oauth-token` **y** la app
  `aws-amplify-us-east-2` instalada en GitHub con acceso al repo. Sin la app
  instalada, el provisioning falla con el falso positivo
  `Unable to assume specified IAM Role`.
- Service role `amplifyconsole-backend-role` (IAM, trust
  `amplify.amazonaws.com` + `amplify.us-east-2.amazonaws.com`, policies
  `AdministratorAccess-Amplify` + `AmplifyBackendDeployFullAccess`) adjunto a la
  app como `iamServiceRoleArn` — requerido para el deploy del backend Gen 2.
- `npx ampx pipeline-deploy` y `npx ampx sandbox` requieren **Node 20**:
  en Node ≥22.18 (y 24) el type-stripping nativo rompe la resolución de
  módulos del CDK assembly (`Cannot find module './auth/resource'`).
  En el build de Amplify se fija con `nvm use 20` (`amplify.yml`, solo fase
  backend; el frontend corre en Node 22). Para sandbox local, instala Node 20
  o corre ampx con un Node 20 en el PATH; `next dev` funciona en cualquiera.
- `cdk bootstrap aws://416338380795/us-east-2` ya se ejecutó una vez
  (stack `CDKToolkit`); no hace falta repetirlo.
- `.amplify/` está ignorado en git y eslint (artefactos generados por
  `pipeline-deploy` en el build).

## Recursos manuales creados

| Recurso | Motivo | Fecha |
|---|---|---|
| App de Amplify Hosting `d365m1ru45ipp0` + conexión GitHub (TOKEN) | `aws amplify create-app` CLI con PAT fine-grained; la consola solo ofrece el flujo Gen 3 | 2026-12-11 |
| Amplify GitHub App `aws-amplify-us-east-2` instalada en GitHub | Sin ella el provisioning falla antes de clonar | 2026-12-12 |
| IAM role `amplifyconsole-backend-role` | Service role para deploys de backend; la CLI no lo crea | 2026-12-12 |
| CDK bootstrap `aws://416338380795/us-east-2` (stack CDKToolkit) | `ampx pipeline-deploy` requiere environment bootstrap | 2026-12-12 |
| Eliminada app `talentocircular` del flujo amplifygen3 | Creada por error con el wizard nuevo; no lee `amplify.yml` ni Gen 2 | 2026-12-11 |

## Sandbox por desarrollador

```bash
npx ampx sandbox --profile tbellodev
# genera amplify_outputs.json local; los datos no se comparten entre devs
```
