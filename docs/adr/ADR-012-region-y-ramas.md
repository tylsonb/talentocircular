# ADR-012 · Región AWS y estrategia de ramas

- **Estado:** Aceptado (2026-12-11)
- **Resuelve:** OP-15 (región) · OP-17 (ramas/proveedor Git)

## Región: `us-east-2`

La cuenta `416338380795` tiene su *home region* en `us-east-2`; los servicios de
la arquitectura (Amplify Hosting SSR, Cognito, AppSync, DynamoDB, Lambda, S3,
SES, EventBridge, CloudWatch) están disponibles en esa región.

**Consecuencia:** todos los comandos AWS y del sandbox usan `--profile tbellodev`
(o la variable `AWS_REGION=us-east-2`). La app vive en la región donde se creó;
desde otra región `app list` la reporta como inexistente.

## Ramas y ambientes

| Rama | Ambiente | Backend | Datos |
|---|---|---|---|
| `main` | Producción (se crea en E8 · TC-035) | `ampx pipeline-deploy` | Propios |
| `develop` | Staging | backend de rama propio | Propios |
| *sandbox local* | Por desarrollador (`npx ampx sandbox`) | aislado | Propios |

- Push a `develop` despliega automáticamente a *staging*.
- `main` y `develop` protegidas en GitHub: PR obligatorio + pipeline CI verde.
- Proveedor Git: **GitHub** (`github.com/tylsonb/talentocircular`).

## Entorno local

- Node.js: el equipo tiene **24.14.0** instalado; la especificación pide Node 22
  LTS (`.nvmrc` = `22`, `engines.node >= 22`, CI con Node 22). Node 24 es
  compatible con el tooling; la build de Hosting corre en el runtime que Amplify
  selecciona.
- Credenciales: `aws login` (sesión por navegador), **sin claves estáticas**.
