# TalentoCircular

> **Comparte lo que sabes. Recibe lo que necesitas.**

TalentoCircular es una plataforma de **intercambio directo de servicios** entre personas, emprendedores y pequeñas empresas de Chile, **sin dinero, sin créditos y sin puntos**. Quien sabe diseñar puede recibir clases de inglés; quien repara computadores puede recibir asesoría contable. El sistema detecta **coincidencias recíprocas** y acompaña el intercambio desde la propuesta hasta la confirmación bilateral de que se cumplió.

- **Demo (staging):** https://develop.d365m1ru45ipp0.amplifyapp.com
- **Repositorio:** https://github.com/tylsonb/talentocircular

---

## El problema

Muchas personas y micro-emprendedores tienen **talento pero no liquidez**: necesitan un logo, una página web, clases o una reparación, y no pueden pagarlo. Al mismo tiempo, tienen habilidades que otros necesitan y que hoy quedan sin usar. El conocimiento existe; lo que falta es una forma confiable de **conectarlo e intercambiarlo**.

## La solución

1. **Publica** lo que ofreces y lo que necesitas (categoría, habilidad, modalidad, ubicación, horas).
2. **Encuentra coincidencias recíprocas:** el sistema cruza ofertas y necesidades con reglas determinísticas y prioriza a quien *ofrece lo que tú necesitas y necesita lo que tú ofreces*, explicando por qué coinciden.
3. **Acuerda e intercambia:** propuesta → aceptación → acuerdo con términos inmutables → confirmación de **ambas** partes.
4. **Construye reputación** con intercambios completados.

## Impacto social

- **Inclusión económica:** acceso a servicios profesionales sin necesidad de dinero; el tiempo y el talento se vuelven moneda de valor.
- **Economía circular del talento:** las habilidades subutilizadas se reaprovechan dentro de la comunidad, igual que la economía circular reaprovecha los materiales.
- **Fortalece a micro y pequeños emprendedores:** obtienen diseño, marketing, tecnología o asesoría para crecer, ofreciendo a cambio lo que ya saben hacer.
- **Comunidad y confianza:** intercambios entre pares, con condiciones transparentes, confirmación bilateral y reputación basada en cumplimiento real.
- **Medible:** el modelo registra intercambios completados, horas intercambiadas y categorías más activas, lo que permite reportar el impacto de la comunidad.

## Funcionalidades de la demo

- Registro, verificación por correo, inicio de sesión y recuperación de contraseña (Cognito).
- Perfil personal y perfil público (sin datos privados).
- Ofertas y necesidades por categoría y habilidad; exploración pública con filtros.
- Coincidencias recíprocas con motivos legibles.
- Propuestas de intercambio, acuerdo y confirmación bilateral.
- **Asistente de IA generativa** (Amazon Bedrock · Claude): a partir de una frase simple redacta la publicación completa (título, descripción, categoría, habilidad, modalidad, horas) y sugiere propuestas de intercambio equilibradas. El usuario siempre revisa y confirma.
- **Panel de administración** con métricas de impacto de la comunidad (usuarios, publicaciones activas, intercambios completados, horas intercambiadas, categorías más activas).
- Rutas privadas protegidas y rol administrador asignado fuera de la aplicación.

## Arquitectura en AWS

```
Navegador ──HTTPS──▶ Amplify Hosting (Next.js 15 SSR, CloudFront)
     │                       │
     │  Cognito (login)      │  SSR con sesión en cookies
     ▼                       ▼
 Amazon Cognito ───JWT───▶ AWS AppSync (GraphQL)
 (User Pool, grupos           │
  USER/ADMIN, Identity Pool)  ├─ lecturas propias ──▶ Amazon DynamoDB
                              └─ operaciones ───────▶ AWS Lambda ──▶ DynamoDB
                                 (catalog, matching,     (IAM mínimo por función)
                                  proposals, agreements…)
```

### Servicios de AWS utilizados

| Servicio | Uso en TalentoCircular |
|---|---|
| **AWS Amplify Gen 2** | Infraestructura como código en TypeScript (`amplify/`): auth, datos y funciones en un solo proyecto |
| **AWS Amplify Hosting** | Hosting de Next.js con SSR, CI/CD automático: cada push a `develop` construye y despliega frontend y backend |
| **Amazon Cognito** | User Pool (correo + código, política de contraseñas, grupos `USER`/`ADMIN`, protección contra enumeración de usuarios) e Identity Pool (acceso invitado de solo lectura) |
| **AWS AppSync** | API GraphQL con autorización por propietario, por participante y por grupo |
| **Amazon DynamoDB** | 16 tablas y 25 índices secundarios diseñados por patrón de acceso (sin `Scan`); recuperación a un punto en el tiempo (PITR) en staging/producción |
| **AWS Lambda** | Lógica de negocio: catálogo, coincidencias, propuestas, acuerdos, moderación, y trigger de post-confirmación de Cognito |
| **AWS IAM** | Un rol por función con acciones y tablas/índices concretos (mínimo privilegio, sin `*`) |
| **AWS CloudFormation / CDK** | Despliegue reproducible de todo el backend por rama (sandbox por desarrollador, staging, producción) |
| **Amazon CloudWatch** | Logs estructurados de Lambdas y builds, sin datos personales |
| **Amazon Bedrock** | IA generativa (Claude Haiku 4.5) vía Amplify AI Kit: asistente de redacción de publicaciones y propuestas, solo para usuarios autenticados y sin enviar datos personales al modelo |
| **AWS Budgets** | Presupuesto mensual con alertas por correo para controlar el gasto |
| **Amazon CloudFront / S3** | Distribución y artefactos del sitio, gestionados por Amplify Hosting |

### Decisiones de seguridad destacadas

- **Escritura solo por Lambda:** las mutaciones autogeneradas de AppSync están deshabilitadas; el cliente nunca puede escribir estado, contadores ni identificadores.
- **Identidad siempre desde el token:** los handlers usan el `sub` de Cognito, nunca un ID enviado por el cliente.
- **Proyecciones públicas:** los perfiles y publicaciones públicas nunca exponen correo, teléfono ni apellido.
- **Defensa en profundidad:** middleware + verificación en servidor (`requireUser`/`requireAdmin`) + reglas de AppSync + IAM.

## Stack

Next.js 15.5 (App Router, SSR) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · React Hook Form + Zod · AWS Amplify Gen 2 · Vitest · Playwright.

## Desarrollo local

```bash
npm ci
# backend personal (requiere Node 20 para ampx y credenciales AWS)
npx ampx sandbox --profile <perfil>
npm run dev            # http://localhost:3000
npm run seed:catalog   # categorías y habilidades iniciales
```

Verificación: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`. Pruebas e2e: `npm run test:e2e`. Pruebas de autorización: `npm run test:authz`.

## Documentación

- `docs/requirements.md` — requisitos del MVP
- `docs/design.md` — diseño técnico
- `docs/data-model.md` — modelo de datos e índices (aprobado)
- `docs/tasks.md` — plan de entregas
- `docs/deployment.md` · `docs/security.md` — operación y seguridad

## Próximos pasos

Negociación con revisiones, valoraciones, notificaciones por correo (SES), fotos de perfil (S3), moderación de contenido (incluida asistida por IA), dominio propio y piloto con una comunidad de emprendedores.
