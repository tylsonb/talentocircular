# TalentoCircular — design.md

> **Spec-Driven Development · Fase 2 de 3** (`requirements.md` → `design.md` → `tasks.md`)
> **Fuente:** `TALENTOCIRCULAR.docx` v2.0 · **Elaborado:** 2026-12-11 · **Estado:** Borrador para revisión
> **Implementa:** los requisitos de `requirements.md` y las restricciones técnicas **RT-01 a RT-06** (punto 2 del documento fuente).

---

## 1. Resumen del diseño

TalentoCircular es una aplicación **Next.js 15.5.x (SSR)** alojada en **AWS Amplify Hosting**, con backend **Amplify Gen 2** definido en TypeScript: **Cognito** (identidad), **AppSync** (API GraphQL), **DynamoDB** (una tabla por entidad lógica), **Lambda** (reglas de negocio y transiciones de estado), **S3** (archivos), **SES** (correo), **EventBridge** (tareas programadas) y **CloudWatch** (observabilidad).

Principios de diseño que guían todas las decisiones:

1. **La identidad viene del token**, nunca del payload (RN-06).
2. **Los clientes no escriben directamente en las tablas de negocio**: toda escritura pasa por un *handler* que valida, autoriza y aplica la transición de estado (ADR-004).
3. **Lo público se proyecta explícitamente**: las consultas públicas devuelven tipos públicos, no los modelos internos (ADR-005).
4. **Integridad por transacciones, condiciones y versión**; operaciones idempotentes (RNF-04).
5. **Lo privilegiado vive en Lambda con IAM mínimo**; Next.js solo conoce identificadores públicos (RT-03).

### 1.1 Cómo el diseño cumple el punto 2 del documento (*Ajustes técnicos*)

| Ajuste técnico | Requisito | Decisión de diseño | Dónde |
|---|---|---|---|
| **1. Amplify y Next.js** | RT-01 | Next.js **15.5.x exacto** (≥ 15.5.15; referencia 15.5.29), *spike* de compatibilidad antes de codificar, *pin* verificado por CI, bot de dependencias sin *bumps* de `next` | ADR-001, §3, §18 |
| **2. Modelo DynamoDB** | RT-02 | Tablas por entidad lógica; patrones de acceso e índices **diseñados y aprobados antes** de E4/E5; sin `Scan` en solicitudes de usuario | ADR-002, §6, §7 |
| **3. Variables y permisos** | RT-03 | Solo `NEXT_PUBLIC_*` de identificadores; operaciones privilegiadas en Lambda con rol IAM propio; verificación automática anti-secretos en CI | ADR-003, §10, §17 |

---

## 2. Decisiones de diseño (ADR resumidos)

| ID | Decisión | Motivo | Consecuencias | Origen |
|---|---|---|---|---|
| **ADR-001** | Fijar **Next.js 15.5.x** exacto; no pasar a 16 sin ADR y suite de compatibilidad | Punto 2.1 del documento: integraciones SSR de Amplify Gen 2 con restricciones de versión | `.npmrc` con `save-exact`, script `check:pins`, ignorar `next` en bot de dependencias. Ver nota de verificación abajo | Documento §13.4 y punto 2 |
| **ADR-002** | **Tabla por entidad lógica** (Amplify Data), sin tabla única | Simplicidad de evolución, autorización e integración con Amplify | Relaciones por ID; índices diseñados *antes* de implementar catálogo y matching | Documento §6.1 y punto 2 |
| **ADR-003** | Next.js sin credenciales; privilegios en Lambda/IAM | Punto 2.3 del documento | Verificación de CI; variables públicas solo identifican recursos | Documento §13.3 y punto 2 |
| **ADR-004** | **Escritura solo vía handlers (Lambda)**; las operaciones CRUD autogeneradas de escritura se deshabilitan | Amplify permitiría que un cliente escriba campos protegidos (estado, contadores, IDs) | Más control; los handlers centralizan validación, autorización y estados | Complemento |
| **ADR-005** | **Lecturas públicas** (`listOffers`, `getOffer`, `listNeeds`, `getNeed`, `getPublicProfile`, `listPublicProfiles`, etc.) mediante Lambda **`catalog`** de solo lectura con **proyección pública** y filtro `ACTIVE` | Las reglas de Amplify son por modelo, no por registro: no pueden ocultar borradores ni campos privados | Cumple REQ-02.5, REQ-07.4 y CS-07 | Complemento |
| **ADR-006** | `Users.id` = `sub` de Cognito (UUID) y `cognitoSub` se conserva como atributo | Un solo identificador de identidad; evita *squatting* de IDs; permite reglas *owner* con `identityClaim('sub')` | `createMyProfile` fuerza `id = sub` | Complemento (§6.2 del documento) |
| **ADR-007** | Atributos y modelos técnicos añadidos: `version`, claves compuestas, `UniquenessLock`, `AdminAuditLog`, `MetricSnapshot` | El documento exige control de versión (§9.6), unicidad (§8) y auditoría (§10.4) pero no define dónde | Ver §6.4 | Complemento |
| **ADR-008** | **Notificaciones**: *outbox* transaccional (la notificación se escribe en la misma transacción) + **DynamoDB Streams** → Lambda que envía correo | Evita doble escritura; desacoplado e idempotente | Fallo de correo no revierte la operación | Documento §9.6, §8 (Lambda 4) |
| **ADR-009** | **Contacto**: consentimiento por participante + consulta mediante handler | Documento §10.6 | Correo/teléfono nunca salen por modelos | Documento §10.6 |
| **ADR-010** | **Reputación** con contadores atómicos en `Users` | Evita recalcular promedios en cada lectura | Se actualizan en la misma transacción que la valoración / finalización | Complemento |
| **ADR-011** | Configuración del cliente Amplify desde `amplify_outputs.json` (no versionado) + `NEXT_PUBLIC_*` validadas | El cliente Data tipado necesita la introspección del esquema incluida en ese archivo | Ver §17 | Complemento (reconcilia §13.3) |

> **Nota de verificación (2026-12-11) para ADR-001.** `@aws-amplify/adapter-nextjs` 1.8.1 declara `next >=13.5.0 <17.0.0` y la documentación más reciente del adaptador de Amplify recomienda Next.js 16.2+ (exige ≥ 15.5.15 en la rama 15). Por tanto **15.5.x es compatible, pero ya no es el único rango posible**. Se mantiene 15.5.x por decisión de la especificación; en 15.5.x el *middleware* debe usar el *runtime edge* (el *runtime* Node en *middleware* requiere 16.2+ según esa documentación). La migración a 16 se evalúa tras el MVP.

---

## 3. Stack y versiones de referencia

Valores **verificados en el registro npm el 2026-12-11**. Se **re-verifican** en TC-001; luego se fijan con versión exacta.

| Componente | Versión de referencia | Política |
|---|---|---|
| Node.js | 22 LTS (local y CI) | Fijar en `.nvmrc` y `engines` |
| **Next.js** | **15.5.29** (último 15.5.x; la etiqueta `latest` es 16.x y **no se usa**) | Exacto; rango permitido `15.5.x ≥ 15.5.15` |
| React / React DOM | 19.1.x (compatible con Next 15.5) | Exacto |
| TypeScript | 5.9.x (hay 7.x publicado; **no adoptar** hasta validar con Amplify y Next 15.5) | Exacto |
| Tailwind CSS | 4.x (4.3.5 de referencia) | Exacto |
| shadcn/ui · Lucide | Última estable al crear el proyecto | Componentes copiados al repo |
| React Hook Form | 7.x (7.93.0) · `@hookform/resolvers` 7.x | Exacto |
| Zod | 4.x (4.6.7); los *resolvers* aceptan 3.25+ y 4 | Exacto |
| `aws-amplify` | 6.22.x | Exacto |
| `@aws-amplify/adapter-nextjs` | 1.8.x (`next >=13.5 <17`, `aws-amplify ^6.21`) | Exacto |
| `@aws-amplify/backend` / `backend-cli` | 1.25.x / 1.10.x (requieren `aws-cdk-lib ^2.257`, `constructs ^10.6`) | Exacto |
| Pruebas | Vitest (unitarias), Playwright (e2e) | Exacto |

**Reglas:** (1) `.npmrc` con `save-exact=true`; (2) `package-lock.json` versionado y `npm ci` en CI/Hosting; (3) `scripts/check-pins.mjs` falla si `next` no cumple `^15\.5\.(\d+)$` exacto y ≥ 15.5.15; (4) bot de dependencias con *ignore* de `next` (mayor y menor) y de `typescript` mayor.

---

## 4. Arquitectura

```mermaid
flowchart LR
  V["Visitante / Usuario"] --> H["Amplify Hosting<br/>Next.js 15.5.x SSR"]
  H --> C["Amazon Cognito<br/>User Pool: USER, ADMIN"]
  H --> A["AWS AppSync<br/>GraphQL"]
  A -->|"consultas propias<br/>(reglas owner/grupo)"| D[("DynamoDB<br/>tabla por entidad")]
  A -->|"operaciones sensibles<br/>y lecturas públicas"| L["Lambda<br/>catalog, matching, proposals,<br/>agreements, moderation"]
  L --> D
  L --> CG["Cognito Admin API<br/>(solo moderation)"]
  D -->|"Streams de Notifications"| N["Lambda notifications"]
  N --> S["Amazon SES"]
  E["EventBridge<br/>tareas programadas"] --> L
  H --> S3[("Amazon S3<br/>privado")]
  L -.-> CW["CloudWatch<br/>logs y alarmas"]
  N -.-> CW
  W["AWS WAF<br/>(producción, si aplica)"] -.-> A
```

### 4.1 Flujo principal (documento §3)

1. El usuario accede a la aplicación Next.js servida por Amplify Hosting.
2. Cognito autentica; los tokens quedan en cookies accesibles al cliente y al servidor (adaptador Amplify para Next.js).
3. El frontend consume AppSync (cliente en navegador para interacciones privadas; cliente en servidor para páginas públicas con acceso invitado).
4. AppSync valida identidad y autorización (modos Cognito User Pool e *identity pool* invitado).
5. Las consultas propias leen DynamoDB directamente; las operaciones sensibles y las lecturas públicas invocan Lambda.
6. Lambda aplica reglas de negocio y escribe en DynamoDB con transacciones.
7. Las notificaciones se escriben en la misma transacción y un *stream* dispara el envío de correo.
8. CloudWatch registra la actividad técnica.

### 4.2 Responsabilidades

| Componente | Responsabilidad |
|---|---|
| Next.js | Interfaz, navegación, renderizado, protección de rutas, experiencia |
| Cognito | Identidad, sesiones, grupos `USER` y `ADMIN` |
| AppSync | Operaciones GraphQL y autorización de entrada |
| DynamoDB | Almacenamiento de entidades |
| Lambda | Validaciones complejas, coincidencias, acuerdos, transiciones de estado, moderación |
| S3 | Fotografías y logos |
| SES | Correo transaccional |
| EventBridge | Tareas programadas (métricas, cierre de necesidades vencidas) |

---

## 5. Estructura del repositorio

Conserva la estructura del documento (§12) y añade `shared`/`scripts`/`docs/adr`. Puede ajustarse sin cambiar responsabilidades.

```
talentocircular/
├─ amplify/
│  ├─ backend.ts                  # composición, permisos IAM finos, streams, schedules
│  ├─ auth/resource.ts            # Cognito + grupos + post-confirmation
│  ├─ data/resource.ts            # modelos, índices, operaciones personalizadas
│  ├─ storage/resource.ts         # S3
│  └─ functions/
│     ├─ catalog/                 # perfiles, negocios, ofertas, necesidades, lecturas públicas
│     ├─ matching/
│     ├─ proposals/
│     ├─ agreements/              # acuerdos, confirmaciones, valoraciones, contacto
│     ├─ notifications/
│     ├─ moderation/              # reportes, suspensión, administración, métricas
│     ├─ post-confirmation/       # agrega al grupo USER
│     └─ _shared/                 # logger, errores, auth, dynamo, transacciones
├─ src/
│  ├─ app/
│  │  ├─ (public)/  (auth)/  (dashboard)/  admin/  api/
│  ├─ components/ { ui, layout, profile, offers, needs, matching, proposals, agreements, admin }
│  ├─ lib/ { amplify, auth, validations, permissions, utils }
│  ├─ services/  hooks/  types/
│  └─ middleware.ts               # runtime edge en Next 15.5.x
├─ scripts/
│  ├─ check-pins.mjs              # RT-01: versión de Next.js y exactitud de pins
│  ├─ check-public-env.mjs        # RT-03: variables públicas y secretos
│  └─ seed-catalog.ts             # categorías y habilidades idempotentes
├─ public/ { icons, images }
├─ docs/
│  ├─ requirements.md  design.md  tasks.md
│  ├─ architecture.md  data-model.md  security.md  deployment.md
│  └─ adr/                        # ADR-001 … ADR-011
├─ amplify.yml  package.json  tsconfig.json  next.config.ts  .npmrc  .nvmrc
```

Los esquemas Zod viven en `src/lib/validations` **sin dependencias de React/Next** para que las Lambdas los importen (esbuild los empaqueta) y cliente y servidor validen con las mismas reglas.

---

## 6. Modelo de datos (DynamoDB vía Amplify Data)

### 6.1 Convenciones

- Una **tabla por modelo**; relaciones por ID; sin claves foráneas.
- `id` UUID v4, salvo los modelos con **clave determinista** (ver §6.4).
- Fechas en ISO-8601 UTC (`createdAt`, `updatedAt`).
- Todo modelo con transiciones de estado lleva `version` (entero; se incrementa en cada cambio).
- Un **mismo identificador de usuario** (`sub`) se usa en `ownerId`, `senderId`, `receiverId`, `participant*Id`, `reviewerId`, etc.

### 6.2 Enumeraciones

| Enum | Valores |
|---|---|
| `Modality` | `ONLINE`, `IN_PERSON`, `HYBRID` |
| `UserStatus` | `ACTIVE`, `SUSPENDED` |
| `PublicationStatus` (Offers/Needs) | `DRAFT`, `ACTIVE`, `PAUSED`, `CLOSED`, `MODERATED` |
| `BusinessStatus` | `ACTIVE`, `INACTIVE`, `MODERATED` |
| `ProposalStatus` | `PENDING`, `NEGOTIATING`, `ACCEPTED`, `REJECTED`, `CANCELLED` |
| `AgreementStatus` | `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `DISPUTED` |
| `ConfirmationType` | `COMMITMENT_FULFILLED` (extensible) |
| `ReportStatus` | `OPEN`, `IN_REVIEW`, `RESOLVED`, `DISMISSED` |
| `ReportReason` | `SPAM`, `INAPPROPRIATE_CONTENT`, `FRAUD_OR_MISLEADING`, `NON_COMPLIANCE`, `HARASSMENT`, `OTHER` |
| `ResolutionAction` | `DISMISS`, `RESUME_AGREEMENT`, `CANCEL_AGREEMENT`, `MODERATE_PUBLICATION`, `SUSPEND_USER` |
| `NotificationEvent` | `PROPOSAL_RECEIVED`, `PROPOSAL_CHANGES_REQUESTED`, `PROPOSAL_ACCEPTED`, `PROPOSAL_REJECTED`, `PROPOSAL_CANCELLED`, `AGREEMENT_CREATED`, `AGREEMENT_STARTED`, `COUNTERPART_CONFIRMED`, `AGREEMENT_COMPLETED`, `CANCELLATION_REQUESTED`, `AGREEMENT_CANCELLED`, `AGREEMENT_DISPUTED`, `REVIEW_RECEIVED`, `PUBLICATION_MODERATED`, `ACCOUNT_SUSPENDED`, `REPORT_RESOLVED` |

### 6.3 Entidades (13 del documento)

Se listan los atributos del documento (§6.2–6.14). **En negrita** los atributos **añadidos** por este diseño y su motivo.

| Modelo | Atributos |
|---|---|
| **Users** | `id` (= `sub`, ADR-006), `cognitoSub`, `firstName`, `lastName`, `displayName`, `email` *(privado)*, `avatarKey`, `bio`, `city`, `commune`, `countryCode` (`CL`), `status`, `createdAt`, `updatedAt`; **`phone`** *(privado, opcional; §10.4/§10.6)*, **`modality`** y **`portfolioUrl`** *(§5.3)*, **`profileCompleted`** *(métrica de perfiles completos)*, **`ratingCount`**, **`ratingSum`**, **`fulfillmentSum`**, **`communicationSum`**, **`completedExchanges`** *(ADR-010)*, **`version`** |
| **BusinessProfiles** | `id`, `ownerId`, `name`, `description`, `categoryId`, `logoKey`, `website`, `city`, `commune`, `status`, `createdAt`, `updatedAt`; **`version`** |
| **Categories** | `id`, `name`, `slug`, `description`, `parentId`, `isActive`; **`scope`** (constante `ALL`, clave de índice de listado) |
| **Skills** | `id`, `categoryId`, `name`, `slug`, `description`, `isActive` |
| **Offers** | `id`, `ownerId`, `businessId`, `skillId`, `title`, `description`, `modality`, `city`, `commune`, `estimatedHours`, `availability`, `requirements`, `status`, `createdAt`, `updatedAt`; **`categoryId`** *(denormalizado desde la habilidad; necesario para el índice "categoría + estado")*, **`searchText`** *(título+descripción normalizados sin tildes, para filtro por palabra clave)*, **`gsiStatusCreated`** *(= `status#createdAt`, clave de orden)*, **`moderationReason`**, **`version`** |
| **Needs** | `id`, `ownerId`, `businessId`, `skillId`, `title`, `description`, `modality`, `city`, `commune`, `expectedHours`, `deadline`, `status`, `createdAt`, `updatedAt`; **`categoryId`**, **`searchText`**, **`gsiStatusCreated`**, **`moderationReason`**, **`version`** |
| **ExchangeProposals** | `id`, `senderId`, `receiverId`, `senderOfferId`, `receiverOfferId`, `requestedNeedId`, `message`, `proposedTerms`, `status`, `createdAt`, `updatedAt`; **`participantIds`** *(lista de 2; regla de lectura)*, **`currentRevision`**, **`gsiStatusUpdated`** (= `status#updatedAt`), **`lockKey`**, **`version`** |
| **ProposalRevisions** | `id`, `proposalId`, `version`, `terms`, `changedBy`, `acceptedBySender`, `acceptedByReceiver`, `createdAt`; **`participantIds`** |
| **ExchangeAgreements** | `id` (**determinista**: `agr_<proposalId>`), `proposalId`, `participantAId`, `participantBId`, `termsSnapshot`, `status`, `acceptedAt`, `startedAt`, `completedAt`, `createdAt`, `updatedAt`; **`termsHash`** *(SHA-256 del snapshot canónico; evidencia de inmutabilidad)*, **`participantIds`**, **`confirmedByA`**, **`confirmedByB`**, **`cancellationRequestedBy`**, **`cancellationReason`**, **`contactSharedByA`**, **`contactSharedByB`**, **`gsiStatusUpdated`**, **`version`** |
| **ExchangeConfirmations** | `id` (**determinista**: `<agreementId>#<participantId>`), `agreementId`, `participantId`, `confirmationType`, `notes`, `confirmedAt`; **`participantIds`** |
| **Reviews** | `id` (**determinista**: `<agreementId>#<reviewerId>`), `agreementId`, `reviewerId`, `reviewedUserId`, `rating`, `comment`, `createdAt`; **`fulfillmentRating`**, **`communicationRating`** *(§5.12)* |
| **Reports** | `id`, `reporterId`, `reportedUserId`, `agreementId`, `offerId`, `reason`, `description`, `status`, `resolution`, `resolvedBy`, `createdAt`, `resolvedAt`; **`needId`**, **`resolutionAction`**, **`version`** |
| **Notifications** | `id` (**determinista**: `<eventId>#<recipientId>`), `recipientId`, `eventType`, `title`, `body`, `resourceType`, `resourceId`, `readAt`, `createdAt`; **`emailStatus`** (`PENDING`/`SENT`/`SKIPPED`/`FAILED`), **`emailSentAt`** |

### 6.4 Modelos técnicos añadidos (ADR-007)

| Modelo | Propósito | Clave |
|---|---|---|
| **UniquenessLock** | Garantiza unicidad de propuestas activas (DynamoDB no tiene restricciones únicas). Se escribe con `attribute_not_exists(id)` en la misma transacción que la propuesta y se **elimina** cuando la propuesta llega a un estado terminal | `id` = clave canónica (§12.1) |
| **AdminAuditLog** | Registro de acciones administrativas (§10.4): `adminId`, `action`, `targetType`, `targetId`, `reason`, `details`, `createdAt` | `id` UUID |
| **MetricSnapshot** | Métricas agregadas diariamente por una tarea programada (§16 del documento) | `id` = `YYYY-MM-DD` |

### 6.5 Estructura de términos (`proposedTerms`, `terms`, `termsSnapshot`)

JSON validado con Zod (`src/lib/validations/proposal.ts`):

```ts
type SideTerms = { title: string; description: string; scope: string;
                   deliverables: string[]; estimatedHours: number };
type ProposalTerms = {
  offered: SideTerms;       // lo que ofrece el emisor
  requested: SideTerms;     // lo que solicita el emisor al receptor
  modality: Modality; location?: { city: string; commune?: string };
  dueDate: string;          // ISO date
  conditions: string;
};
```

### 6.6 Tipos públicos (proyecciones)

`PublicProfile` (id, displayName, avatar URL, bio, city, commune, modality, portfolioUrl, `RatingSummary`, ofertas/necesidades activas) · `PublicBusiness` · `PublicOffer` · `PublicNeed` · `RatingSummary` (promedio, total, promedios de cumplimiento y comunicación, intercambios completados) · `Match` / `MatchReason` · `Paged<T>` (`items`, `nextToken`). **Ninguno** contiene `email`, `phone`, `firstName`, `lastName`, `cognitoSub` ni campos de moderación.

---

## 7. Patrones de acceso e índices (RT-02 · gate previo a E4/E5)

> **Regla:** cada pantalla o endpoint debe poder responderse con una `Query` sobre una clave o índice listado aquí. Si aparece un patrón nuevo, se **agrega aquí primero**.
> Los índices se declaran con `secondaryIndexes` de Amplify Data. Las claves de orden compuestas (`status#fecha`) se mantienen como **atributos explícitos** (`gsiStatusCreated`, `gsiStatusUpdated`) escritos por los *handlers*, para no depender de la sintaxis de claves compuestas. Los nombres reales de índice se leen de la definición CDK y se pasan a las Lambdas por variable de entorno (no se escriben a mano).

### 7.1 Índices por modelo

| Modelo | Índice | Partición (PK) | Orden (SK) | Cubre |
|---|---|---|---|---|
| Users | `byStatus` | `status` | `createdAt` | Listado de usuarios para admin |
| BusinessProfiles | `byOwner` | `ownerId` | `createdAt` | Mis negocios |
| Categories | `byScope` | `scope` (`ALL`) | `name` | Listar categorías (tabla pequeña) |
| Skills | `byCategory` | `categoryId` | `name` | Habilidades por categoría |
| Offers | `byOwner` | `ownerId` | `createdAt` | **Ofertas por propietario** |
| Offers | `byCategoryStatus` | `categoryId` | `gsiStatusCreated` | **Ofertas por categoría y estado** |
| Offers | `byCityStatus` | `city` | `gsiStatusCreated` | Exploración por ubicación |
| Offers | `byStatus` | `status` | `createdAt` | Moderación (solo admin) |
| Needs | `byOwner` · `byCategoryStatus` · `byCityStatus` · `byStatus` | ídem Offers | ídem Offers | **Necesidades por propietario**; **por categoría y estado**; ubicación; moderación |
| ExchangeProposals | `bySender` | `senderId` | `createdAt` | **Propuestas enviadas por usuario** |
| ExchangeProposals | `byReceiverStatus` | `receiverId` | `gsiStatusUpdated` | **Propuestas recibidas por usuario y estado** |
| ProposalRevisions | `byProposal` | `proposalId` | `version` | Historial de revisiones |
| ExchangeAgreements | `byParticipantA` | `participantAId` | `gsiStatusUpdated` | **Acuerdos por participante y estado** (lado A) |
| ExchangeAgreements | `byParticipantB` | `participantBId` | `gsiStatusUpdated` | Ídem (lado B); el cliente combina ambos resultados |
| ExchangeAgreements | `byStatus` | `status` | `updatedAt` | Intercambios para admin |
| ExchangeConfirmations | `byAgreement` | `agreementId` | `confirmedAt` | Confirmaciones del acuerdo |
| Reviews | `byReviewedUser` | `reviewedUserId` | `createdAt` | Valoraciones de un usuario |
| Reviews | `byAgreement` | `agreementId` | `createdAt` | Valoraciones de un acuerdo |
| Reports | `byStatus` | `status` | `createdAt` | **Reportes por estado** |
| Notifications | `byRecipient` | `recipientId` | `createdAt` | **Notificaciones por destinatario y fecha** |
| AdminAuditLog | `byAdmin` · `byTarget` | `adminId` · `targetId` | `createdAt` | Auditoría |

### 7.2 Patrones de acceso

| AP | Pantalla / operación | Consulta | Índice |
|---|---|---|---|
| AP-01 | Mi perfil | `GetItem` | Users (PK) |
| AP-02 | Mis ofertas / necesidades | `Query ownerId` | `byOwner` |
| AP-03 | Explorar por categoría | `Query categoryId, begins_with(gsiStatusCreated, 'ACTIVE#')` | `byCategoryStatus` |
| AP-04 | Explorar por ubicación | `Query city, begins_with('ACTIVE#')` (+ filtro comuna/modalidad) | `byCityStatus` |
| AP-05 | Explorar sin filtros | *Fan-out* en paralelo por cada categoría activa y mezcla por fecha; el cursor es un mapa `categoryId → LastEvaluatedKey` | `byCategoryStatus` |
| AP-06 | Palabra clave | AP-03/04/05 + `FilterExpression contains(searchText, :kw)` sobre páginas acotadas | ídem |
| AP-07 | Propuestas enviadas | `Query senderId` | `bySender` |
| AP-08 | Propuestas recibidas | `Query receiverId [, begins_with(status)]` | `byReceiverStatus` |
| AP-09 | Revisiones de una propuesta | `Query proposalId` | `byProposal` |
| AP-10 | Mis acuerdos | `Query participantAId` + `Query participantBId` (combinar) | `byParticipantA/B` |
| AP-11 | Confirmaciones / valoraciones del acuerdo | `Query agreementId` | `byAgreement` |
| AP-12 | Valoraciones de un usuario | `Query reviewedUserId` | `byReviewedUser` |
| AP-13 | Mis notificaciones | `Query recipientId` (orden descendente) | `byRecipient` |
| AP-14 | Cola de reportes | `Query status` | Reports `byStatus` |
| AP-15 | Candidatos de coincidencia | `Query categoryId, begins_with('ACTIVE#')` por cada necesidad/oferta del usuario | `byCategoryStatus` |
| AP-16 | Listados de admin | `Query status` | `byStatus` |

### 7.3 Límites aceptados del MVP

- El filtro por palabra clave se evalúa **después** de leer la página (consume capacidad de lectura): por eso la consulta siempre está **acotada** y **paginada**.
- `byStatus` tiene pocas particiones (cardinalidad baja); es aceptable solo para uso administrativo y volumen de piloto.
- El conteo de métricas usa una tarea programada con lectura completa **fuera del camino del usuario**; se revisa al crecer el volumen.
- Búsqueda textual avanzada: evaluación posterior al MVP (RT-02.5).

---

## 8. Autorización

### 8.1 Identidad

- `sub` del token de Cognito = identidad. Los *handlers* la leen de `event.identity`, nunca de `arguments`.
- Grupos del token: `USER`, `ADMIN`. El grupo `ADMIN` se verifica en **cada** operación administrativa.
- Cada *handler* mutador llama `assertActiveUser(sub)`: rechaza si `Users.status = SUSPENDED`, aunque el token siga vigente (RNF-01).

### 8.2 Reglas de las operaciones autogeneradas (AppSync)

Se **deshabilitan** las operaciones de escritura y suscripciones autogeneradas (`disableOperations`) en todos los modelos de negocio (ADR-004). Quedan solo lecturas:

| Modelo | Lectura directa por AppSync |
|---|---|
| Users, BusinessProfiles, Offers, Needs | Propietario (`ownerDefinedIn(...)` con `identityClaim('sub')`) y grupo `ADMIN` |
| ExchangeProposals, ProposalRevisions, ExchangeAgreements, ExchangeConfirmations | Participantes (`ownerDefinedIn('participantIds')`) y grupo `ADMIN` |
| Reviews | Autor/valorado y `ADMIN` (lectura pública mediante `catalog`) |
| Reports | Solo `ADMIN` |
| Notifications | Destinatario (`recipientId`) |
| Categories, Skills | Invitado y autenticado (datos públicos de referencia) |
| UniquenessLock, AdminAuditLog, MetricSnapshot | **Sin acceso de clientes** (solo IAM de Lambda) |

> La sintaxis exacta de las reglas (incluido *owner* con lista de propietarios) se valida contra la versión fijada en TC-004/TC-005 y se **cubre con pruebas de autorización** (CS-01…CS-07).

### 8.3 Matriz de operaciones

| Operación | Invitado | USER | ADMIN | Regla adicional en handler |
|---|:-:|:-:|:-:|---|
| Lecturas públicas (`listOffers`, `getOffer`, `listNeeds`, `getNeed`, `getPublicProfile`, `listPublicProfiles`, `listCategories`, `listSkills`, `getUserReviews`, `getUserRatingSummary`) | ✔ | ✔ | ✔ | Solo `ACTIVE`; proyección pública |
| `createMyProfile`, `updateMyProfile` | ✘ | ✔ | ✔ | `id = sub`, email del token; campos protegidos no editables |
| `create/updateBusinessProfile` | ✘ | ✔ | ✘ | Propietario |
| `create/update/pause/close Offer|Need` | ✘ | ✔ | ✘ | Propietario; transición válida; no `MODERATED` |
| `getMyMatches`, `getMatchDetails` | ✘ | ✔ | ✘ | Solo datos del usuario |
| `createProposal` | ✘ | ✔ | ✘ | Activos, no auto-propuesta, sin duplicado |
| `requestProposalChanges`, `acceptProposal`, `rejectProposal`, `cancelProposal` | ✘ | ✔ | ✘ | Participante y rol correcto (receptor/emisor), versión |
| `startAgreement`, `confirmCommitment`, `requestCancellation`, `reportAgreementIssue` | ✘ | ✔ | ✘ | Participante; estado válido |
| `shareContact`, `getCounterpartContact` | ✘ | ✔ | ✘ | Participante y consentimiento |
| `createReview` | ✘ | ✔ | ✘ | Acuerdo `COMPLETED`, participante, una por acuerdo |
| `listMyNotifications`, `markNotificationRead` | ✘ | ✔ | ✘ | Destinatario |
| Operaciones administrativas (§9.1) | ✘ | ✘ | ✔ | Grupo `ADMIN` validado en backend; auditoría |

---

## 9. API GraphQL (AppSync)

### 9.1 Operaciones

| Dominio | Operación | Tipo | Resuelve |
|---|---|---|---|
| Usuario | `getMyProfile` | Query | AppSync (modelo, *owner*) |
| | `getPublicProfile`, `listPublicProfiles`, `listCategories`, `listSkills` | Query | Lambda `catalog` (categorías/habilidades pueden resolverse por AppSync) |
| | `createMyProfile`, `updateMyProfile`, `createBusinessProfile`, `updateBusinessProfile` | Mutation | Lambda `catalog` |
| | *(añadida)* `listMyBusinessProfiles`, `getPublicBusinessProfile` | Query | AppSync (*owner*) / `catalog` |
| Publicaciones | `listOffers`, `getOffer`, `listNeeds`, `getNeed` | Query | Lambda `catalog` (público) |
| | `listMyOffers`, `listMyNeeds` | Query | AppSync (índice `byOwner`, *owner*) |
| | `createOffer`, `updateOffer`, `pauseOffer`, `closeOffer`, `createNeed`, `updateNeed`, `pauseNeed`, `closeNeed` | Mutation | Lambda `catalog` |
| Coincidencias | `getMyMatches`, `getMatchDetails` | Query | Lambda `matching` |
| Propuestas | `listSentProposals`, `listReceivedProposals`, `getProposal` | Query | AppSync (índices, participantes) |
| | `createProposal`, `requestProposalChanges`, `acceptProposal`, `rejectProposal`, `cancelProposal` | Mutation | Lambda `proposals` |
| Acuerdos | `listMyAgreements`, `getAgreement` | Query | AppSync (índices, participantes) |
| | `startAgreement`, `confirmCommitment`, `requestCancellation`, `reportAgreementIssue` | Mutation | Lambda `agreements` |
| | *(añadidas)* `shareContact`, `getCounterpartContact` | Mutation / Query | Lambda `agreements` |
| Reputación | `createReview` | Mutation | Lambda `agreements` |
| | `getUserReviews`, `getUserRatingSummary` | Query | Lambda `catalog` (proyección pública) |
| Notificaciones | *(añadidas)* `listMyNotifications` | Query | AppSync (`byRecipient`) |
| | *(añadida)* `markNotificationRead` | Mutation | Lambda `notifications` |
| Administración | `listUsersForAdmin`, `suspendUser`, `moderatePublication`, `listReportsForAdmin`, `resolveReport`, `manageCategories` | Query/Mutation | Lambda `moderation` |
| | *(añadidas)* `listPublicationsForAdmin`, `listAgreementsForAdmin`, `getAdminMetrics` | Query | Lambda `moderation` |

Las operaciones *(añadidas)* completan funcionalidades exigidas por el documento (§5.12–5.13, §10.6, §11.2) que no figuraban en la lista de §7.

### 9.2 Errores estándar

Los *handlers* devuelven errores tipados (`errorType` de GraphQL) para que la interfaz reaccione sin interpretar texto:

`UNAUTHENTICATED` · `FORBIDDEN` · `NOT_FOUND` · `VALIDATION_ERROR` (con detalle por campo) · `CONFLICT` (versión desactualizada, duplicado) · `INVALID_STATE_TRANSITION` · `USER_SUSPENDED` · `RATE_LIMITED`.

---

## 10. Funciones Lambda

Documento §8 propone 5 funciones y permite agruparlas. Este diseño usa **5 del documento + 2 de apoyo**, sin una Lambda por CRUD.

| Función | Responsabilidades | Tablas (acceso) | Otros permisos |
|---|---|---|---|
| **catalog** *(apoyo)* | Perfil, negocio, ofertas, necesidades; lecturas públicas con proyección; reputación pública | Users, BusinessProfiles, Offers, Needs (lectura/escritura); Categories, Skills, Reviews (lectura) | — |
| **matching** (MatchingService) | Candidatos, reciprocidad, filtros, exclusiones, puntuación y motivos | Offers, Needs, Users (solo lectura + sus índices) | — |
| **proposals** (ProposalService) | Crear, validar, evitar duplicados, revisiones, aceptar/rechazar/cancelar; crea acuerdo al aceptar | Offers, Needs, Users (lectura); ExchangeProposals, ProposalRevisions, UniquenessLock, ExchangeAgreements, Notifications (escritura) | — |
| **agreements** (AgreementService) | Iniciar, confirmar, completar, cancelar, disputar, contacto, valoraciones | ExchangeAgreements, ExchangeConfirmations, Reviews, Reports, Notifications (escritura); Users (contadores y contacto) | — |
| **notifications** (NotificationService) | Marcar leídas; procesar *stream* → correo idempotente; reintentos | Notifications (lectura/escritura); Users (lectura de correo) | `ses:SendEmail` limitado a la identidad verificada; lectura del *stream* de Notifications |
| **moderation** (ModerationService) | Reportes, suspensión, moderación, categorías, auditoría, métricas programadas | Users, Offers, Needs, Reports, Categories, Skills, ExchangeAgreements, AdminAuditLog, MetricSnapshot | `cognito-idp:AdminDisableUser`, `AdminEnableUser`, `AdminUserGlobalSignOut` **solo sobre el User Pool** |
| **post-confirmation** *(apoyo)* | Agrega al grupo `USER` tras confirmar | — | `cognito-idp:AdminAddUserToGroup` solo sobre el User Pool |

**IAM mínimo (RT-03, RNF-03):** cada función recibe un rol propio con acciones concretas (`GetItem`, `Query`, `PutItem`, `UpdateItem`, `TransactWriteItems`) sobre **ARNs de tablas e índices específicos**; ninguna usa `*`. Los permisos se conceden en `backend.ts` a partir de `backend.data.resources.tables[...]` (permisos de lectura o escritura por tabla) y se revisan en TC-006.

**Variables de entorno de Lambda (no secretas):** nombres de tabla e índice (generados por CDK), `USER_POOL_ID`, `SES_FROM_ADDRESS`, `APP_URL`, `STAGE`, `LOG_LEVEL`. **No** se guardan secretos en el repositorio; si apareciera alguno, se usa el mecanismo de secretos de Amplify/Secrets Manager.

**Dependencias circulares:** al usar una función como *handler* de `data` y a la vez leer sus tablas, agrupar la función en el mismo grupo de recursos que `data` (`resourceGroupName: 'data'`) para evitar ciclos entre *stacks*.

### 10.1 Esqueleto común de *handler*

```ts
// amplify/functions/_shared/handler.ts (ilustrativo)
export const route = (table: Record<string, Op>) => async (event: AppSyncResolverEvent<any>) => {
  const log = logger.child({ requestId: event.request?.headers?.['x-amzn-requestid'], field: event.info.fieldName });
  const sub = event.identity && 'sub' in event.identity ? event.identity.sub : undefined; // identidad verificada
  const groups = (event.identity as any)?.groups ?? [];
  const op = table[event.info.fieldName];
  if (!op) throw new AppError('NOT_FOUND');
  if (op.auth === 'user' || op.auth === 'admin') { if (!sub) throw new AppError('UNAUTHENTICATED'); await assertActiveUser(sub); }
  if (op.auth === 'admin' && !groups.includes('ADMIN')) throw new AppError('FORBIDDEN');
  const input = op.schema.safeParse(event.arguments);            // Zod compartido
  if (!input.success) throw new AppError('VALIDATION_ERROR', input.error.flatten());
  return op.run({ sub, groups, input: input.data, log });         // nunca usa IDs del payload como identidad
};
```

---

## 11. Estados y transiciones

Toda transición se valida en el *handler* y se escribe con **condición de estado + versión** (§12).

### 11.1 Publicaciones (Offers / Needs)

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> ACTIVE: publicar
  ACTIVE --> PAUSED: pausar
  PAUSED --> ACTIVE: reactivar
  DRAFT --> CLOSED: cerrar
  ACTIVE --> CLOSED: cerrar
  PAUSED --> CLOSED: cerrar
  DRAFT --> MODERATED: admin
  ACTIVE --> MODERATED: admin
  PAUSED --> MODERATED: admin
  MODERATED --> ACTIVE: admin
  MODERATED --> CLOSED: admin
```

### 11.2 Propuestas

```mermaid
stateDiagram-v2
  [*] --> PENDING: createProposal
  PENDING --> NEGOTIATING: requestProposalChanges
  NEGOTIATING --> NEGOTIATING: nueva revisión
  PENDING --> ACCEPTED: acceptProposal
  NEGOTIATING --> ACCEPTED: ambas partes aceptan la revisión vigente
  PENDING --> REJECTED: rejectProposal receptor
  NEGOTIATING --> REJECTED: rejectProposal receptor
  PENDING --> CANCELLED: cancelProposal emisor
  NEGOTIATING --> CANCELLED: cancelProposal emisor
  ACCEPTED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
```

### 11.3 Acuerdos

```mermaid
stateDiagram-v2
  [*] --> ACCEPTED: propuesta aceptada
  ACCEPTED --> IN_PROGRESS: startAgreement
  ACCEPTED --> CANCELLED: requestCancellation
  IN_PROGRESS --> COMPLETED: ambas confirmaciones
  IN_PROGRESS --> CANCELLED: cancelación acordada
  IN_PROGRESS --> DISPUTED: reportAgreementIssue
  DISPUTED --> IN_PROGRESS: resolución admin RESUME
  DISPUTED --> CANCELLED: resolución admin CANCEL
  COMPLETED --> [*]
  CANCELLED --> [*]
```

### 11.4 Reportes

`OPEN → IN_REVIEW → RESOLVED | DISMISSED` (terminales: `RESOLVED`, `DISMISSED`).

---

## 12. Transacciones y concurrencia (RNF-04)

Reglas generales: `TransactWriteItems` (con `ClientRequestToken` derivado de la operación para idempotencia), `ConditionExpression` en cada ítem, `version` esperada enviada por el cliente cuando corresponda, reintento acotado (máx. 3) ante `TransactionCanceledException` por conflicto.

### 12.1 `createProposal` (sin duplicados)

Clave canónica del candado: `PROPOSAL#` + participantes **ordenados** + publicaciones relacionadas **ordenadas** (o *hash* de los títulos normalizados si no hay publicaciones), de modo que A→B y B→A equivalentes colisionan.

Transacción: `Put ExchangeProposals` (`attribute_not_exists(id)`) + `Put ProposalRevisions` v1 + `Put UniquenessLock` (`attribute_not_exists(id)`) + `Put Notifications` (receptor). Si el candado existe → `CONFLICT` (duplicado). El candado se **elimina** al llegar la propuesta a `REJECTED`, `CANCELLED` o `ACCEPTED`.

### 12.2 `acceptProposal` (aceptación bilateral → acuerdo)

```mermaid
sequenceDiagram
  participant R as Receptor
  participant AS as AppSync
  participant P as Lambda proposals
  participant DB as DynamoDB
  R->>AS: acceptProposal(proposalId, expectedVersion)
  AS->>P: identity.sub, arguments
  P->>DB: Get Proposal + revisión vigente
  P->>P: valida receptor, estado, versión, usuarios activos
  P->>DB: TransactWriteItems
  Note over DB: 1 Update Revision (acceptedByReceiver = true)<br/>2 Update Proposal (status ACCEPTED, version + 1)<br/>3 Put Agreement (id agr_proposalId, snapshot + hash)<br/>4 Delete UniquenessLock<br/>5 Put Notifications x2
  DB-->>P: OK o TransactionCanceled
  P-->>R: acuerdo creado / CONFLICT
```

Condiciones: Proposal `status IN (PENDING, NEGOTIATING) AND version = :v`; Revision `acceptedByReceiver = false AND version = currentRevision`; Agreement `attribute_not_exists(id)` (un acuerdo por propuesta). Si el emisor responde a una revisión del receptor, el mismo patrón aplica con los papeles invertidos. El *snapshot* se copia de la revisión vigente y su *hash* se guarda en `termsHash`.

### 12.3 `confirmCommitment` (finalización bilateral)

1. Leer acuerdo (versión `v`, estado `IN_PROGRESS`).
2. Si la contraparte **ya** confirmó → transacción de **finalización**: `Put Confirmation` (id determinista, `attribute_not_exists`) + `Update Agreement` (`status = COMPLETED`, `completedAt`, flag propio, `version = v+1`; condición `version = :v AND status = IN_PROGRESS`) + `Update Users` ×2 (`completedExchanges + 1`) + `Put Notifications` ×2.
3. Si no → transacción simple: `Put Confirmation` + `Update Agreement` (solo flag propio) + `Put Notification` a la contraparte.
4. **Confirmaciones simultáneas:** ambas leen `v` sin confirmaciones; una gana la condición de versión, la otra recibe `TransactionCanceled`, relee, ve la confirmación de la contraparte y finaliza. Resultado: **una sola finalización**.
5. La confirmación duplicada del mismo participante falla por `attribute_not_exists(id)` → se responde de forma idempotente (sin error ni cambios).

### 12.4 `createReview`

`ConditionCheck` sobre Agreement (`status = COMPLETED` y reviewer ∈ participantes) + `Put Reviews` (id determinista `<agreementId>#<reviewerId>`, `attribute_not_exists`) + `Update Users` del valorado (`ADD ratingCount 1, ratingSum :r, fulfillmentSum :f, communicationSum :c`) + `Put Notification`. Una valoración por participante por acuerdo queda garantizada por la clave determinista.

### 12.5 Cancelación, disputa y resolución

- `requestCancellation` en `ACCEPTED`: `Update Agreement` (`CANCELLED`, motivo) con condición de versión y estado.
- `requestCancellation` en `IN_PROGRESS`: primera llamada registra `cancellationRequestedBy`; si la llama la **contraparte**, el acuerdo pasa a `CANCELLED`. Quien solicitó no puede completar la cancelación solo.
- `reportAgreementIssue`: `Put Reports` + `Update Agreement` (`DISPUTED`) en una transacción. En `DISPUTED` se rechaza completar o cancelar unilateralmente.
- `resolveReport`: `Update Reports` + (según `ResolutionAction`) `Update Agreement`/`Offers`/`Users` + `Put AdminAuditLog` + notificaciones.

### 12.6 Transiciones de publicaciones

`Update ... SET status, gsiStatusCreated, version = version + 1 ... CONDITION status IN (:permitidos) AND version = :v`.

---

## 13. Notificaciones y eventos (ADR-008)

1. **Productor:** cada transacción de negocio incluye `Put Notifications` con id determinista `<eventId>#<recipientId>` y `emailStatus = PENDING` (o `SKIPPED` si el evento no envía correo). Un reintento de la misma operación reutiliza el id y no duplica.
2. **Consumidor:** el *stream* de la tabla Notifications invoca la Lambda `notifications`. Para cada registro `INSERT` con `emailStatus = PENDING`: obtiene el correo del destinatario (Users), envía por SES y hace `Update` condicional (`emailStatus = PENDING` → `SENT`, `emailSentAt`). Si dos entregas concurrentes ocurren, solo una gana la condición.
3. **Fallos:** reintentos con *backoff* y destino de mensajes fallidos (DLQ); estado `FAILED` visible en logs/alarma. Un fallo de correo **no** revierte la operación (REQ-16.4).
4. **Plantillas:** texto sencillo en español sin datos privados innecesarios; enlaces a la aplicación (`APP_URL`).
5. **Tareas programadas (EventBridge):** (a) `MetricSnapshot` diario; (b) cierre de necesidades vencidas (OP-14); (c) reintento de correos `FAILED`.

---

## 14. Coincidencias (reglas determinísticas, sin IA)

**Entrada:** usuario `U` con ofertas `ACTIVE` `O_U` y necesidades `ACTIVE` `N_U`.

1. **Candidatos:** para cada necesidad `n ∈ N_U`, `Query byCategoryStatus` (AP-15) de ofertas `ACTIVE` de esa categoría; para cada oferta `o ∈ O_U`, ídem con necesidades. Tope por consulta (propuesta: 100).
2. **Exclusiones:** publicaciones de `U`; no `ACTIVE`; propietarios `SUSPENDED`; modalidades incompatibles (`ONLINE` ↔ `IN_PERSON`).
3. **Dirección:** una candidata es *recíproca* si el propietario `B` tiene una necesidad que coincide con alguna oferta de `U` **y** `B` ofrece algo que coincide con una necesidad de `U`; si solo se cumple un lado, es *unidireccional*.
4. **Puntuación** (pesos iniciales, configurables sin cambiar contratos):

| Motivo | Código | Puntos |
|---|---|---|
| Reciprocidad por misma habilidad | `RECIPROCAL_SKILL` | +60 |
| Reciprocidad por misma categoría | `RECIPROCAL_CATEGORY` | +40 |
| Misma habilidad (un lado) | `SKILL_MATCH` | +30 |
| Misma categoría (un lado) | `CATEGORY_MATCH` | +15 |
| Misma modalidad / alguna híbrida | `SAME_MODALITY` | +10 |
| Misma comuna | `SAME_COMMUNE` | +10 |
| Misma ciudad | `SAME_CITY` | +5 |
| Horas similares (±25 %) | `SIMILAR_HOURS` | +5 |

5. **Orden:** recíprocas primero; luego puntaje descendente; desempate por `createdAt` descendente y `id` (**determinístico**).
6. **Salida:** `Match { counterpartUserId, displayName, myPublicationId, theirPublicationId, type: RECIPROCAL | ONE_WAY, score, reasons[] }`, paginada. `getMatchDetails` devuelve los motivos y la propuesta sugerida precargada.
7. **No se persisten** coincidencias en el MVP (se calculan bajo demanda); si el costo lo exige, se agregará un modelo de caché con ADR.

---

## 15. Seguridad

### 15.1 Cognito

- User Pool con inicio de sesión por correo, verificación por código, recuperación de contraseña por correo, política de contraseñas (OP-11), `PreventUserExistenceErrors` activo.
- Grupos `USER` y `ADMIN`. El usuario se agrega a `USER` en *post-confirmation*. **No hay atributos personalizados que otorguen roles** y el cliente del *pool* no puede escribir `cognito:groups`.
- `ADMIN` se asigna **fuera de banda** (`scripts/promote-admin.ts` con credenciales IAM de operador, jamás desde la aplicación), con auditoría.
- Correo de Cognito: usar **SES** en *staging*/producción (el remitente por defecto de Cognito tiene límites bajos).
- Suspensión: `AdminDisableUser` + `AdminUserGlobalSignOut` + `Users.status = SUSPENDED`; además, `assertActiveUser` cubre tokens vigentes.

### 15.2 Datos y privacidad (REQ-02.5, REQ-17, CS-07)

- Los modelos con datos privados no son legibles por terceros (§8.2); lo público sale de `catalog` con proyección fija.
- Contacto: `shareContact(agreementId)` marca `contactSharedByA/B`; `getCounterpartContact` devuelve correo/teléfono **solo** si el solicitante es participante y la contraparte autorizó. Revocable (REQ-17.4).
- Reportante anónimo para el reportado: los reportes solo los lee `ADMIN`.
- Logs sin PII: se registran IDs y códigos, no correos ni contenido de mensajes.

### 15.3 Archivos (S3)

- Bucket **privado**, cifrado, sin ACL públicas, bloqueo de acceso público activo.
- Rutas por tipo: `avatars/{entity_id}/*`, `logos/{entity_id}/*` (lectura invitada+autenticada; escritura del dueño) y `private/{entity_id}/*` (solo dueño). Las fotos públicas se entregan con URL temporales generadas por Amplify Storage (**ruta controlada**).
- Validación de tipo (JPEG/PNG/WebP) y tamaño (OP-13) en cliente y verificación de formato/prefijo de la *key* al registrarla en el perfil.

### 15.4 Aplicación web

- Cabeceras de seguridad (CSP restrictiva, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) vía `next.config.ts`/`headers()`.
- `next` (parámetro de retorno tras login) validado con `safeRedirectPath()`: solo rutas internas relativas (evita *open redirect*).
- **El *middleware* no es la única barrera:** `requireUser()` / `requireAdmin()` se invocan en layouts, *Server Actions* y rutas `api/` del servidor.
- WAF en producción (decisión en TC-035): limitación de tasa sobre AppSync y reglas administradas básicas; introspección de GraphQL a evaluar en producción.

### 15.5 Cadena de suministro (RT-01/RT-03)

`npm ci`, *lockfile* versionado, `check:pins`, `check:env` (falla si hay `NEXT_PUBLIC_*` con `SECRET|KEY|TOKEN|PASSWORD|ACCESS` en el nombre, o patrones `AKIA…`/`ASIA…`/claves privadas en el código), auditoría de dependencias en CI y *ignore* de `next` en el bot de actualizaciones.

---

## 16. Frontend

### 16.1 Rutas (App Router)

| Grupo | Rutas |
|---|---|
| `(public)` | `/` · `/explorar` · `/explorar/ofertas/[id]` · `/explorar/necesidades/[id]` · `/categorias` · `/categorias/[slug]` · `/como-funciona` · `/perfiles/[id]` · `/negocios/[id]` |
| `(auth)` | `/iniciar-sesion` · `/registro` · `/confirmar-correo` · `/recuperar-contrasena` · `/restablecer-contrasena` |
| `(dashboard)` | `/onboarding` · `/dashboard` · `/mis-ofertas` (+`/nueva`, `/[id]/editar`) · `/mis-necesidades` (idem) · `/coincidencias` · `/propuestas` (+`/[id]`) · `/intercambios` (+`/[id]`) · `/notificaciones` · `/mi-perfil` (+`/negocios`) |
| `admin` | `/admin` · `/admin/usuarios` · `/admin/publicaciones` · `/admin/categorias` · `/admin/reportes` · `/admin/intercambios` · `/admin/estadisticas` |

### 16.2 Protección de rutas (CA-17)

1. `src/middleware.ts` (**runtime edge** en 15.5.x): redirige a `/iniciar-sesion?next=<ruta>` si no hay sesión válida en rutas `(dashboard)` y `admin`. Primera barrera, no la única.
2. `requireUser()` en `(dashboard)/layout.tsx`, *Server Actions* y rutas `api/`; si falta perfil → `/onboarding`.
3. `requireAdmin()` en `admin/layout.tsx` y en cada acción de admin (grupo `ADMIN` en el token) — el backend lo revalida.

### 16.3 Datos y estado

- **Páginas públicas:** *Server Components* con cliente Data de servidor en modo invitado y revalidación; consumen solo operaciones públicas.
- **Interacciones privadas:** componentes cliente con cliente Data en navegador y *hooks* en `src/hooks`.
- No se añaden librerías de estado/caché fuera del stack sin ADR (RT-06).

### 16.4 Formularios y validación

React Hook Form + Zod (`src/lib/validations`), **mismo esquema** en cliente y *handlers*. Límites iniciales (ajustables):

| Campo | Regla |
|---|---|
| `displayName` | 2–60 caracteres |
| `bio` | ≤ 500 |
| Título (oferta/necesidad/propuesta) | 5–120 |
| Descripción | 20–2000 |
| Requisitos / condiciones | ≤ 1000 |
| Horas estimadas | > 0 y ≤ 500 |
| URL (portafolio/sitio) | `http`/`https` |
| Calificaciones | entero 1–5 |
| Fecha límite | ≥ hoy |

### 16.5 UI y accesibilidad

shadcn/ui + Tailwind, *mobile-first*, foco visible, etiquetas y mensajes de error asociados (`aria-describedby`, `aria-live`), contraste AA, navegación por teclado, estados de carga/vacío/error en cada lista. Textos en español (Chile). Iconografía con Lucide.

---

## 17. Configuración y variables

### 17.1 Públicas (Next.js) — solo identificadores (RT-03)

| Variable | Contenido |
|---|---|
| `NEXT_PUBLIC_APP_URL` | URL pública de la aplicación |
| `NEXT_PUBLIC_REGION` | Región AWS |
| `NEXT_PUBLIC_USER_POOL_ID` | ID del User Pool |
| `NEXT_PUBLIC_USER_POOL_CLIENT_ID` | ID del cliente del User Pool |
| `NEXT_PUBLIC_APPSYNC_URL` | Endpoint GraphQL |
| `NEXT_PUBLIC_S3_BUCKET_NAME` | Nombre del bucket |

Estos valores **identifican** recursos; no otorgan permisos. **Ninguna** clave privada, token ni credencial AWS puede vivir en `NEXT_PUBLIC_*`, en Next.js ni en el repositorio.

### 17.2 Reconciliación con `amplify_outputs.json` (ADR-011)

El cliente Data tipado (`client.models`, `client.queries`, `client.mutations`) requiere la **introspección del esquema** que se genera en `amplify_outputs.json` (por ambiente; *sandbox*: `ampx sandbox`; Hosting: durante el build). Por eso:

- `amplify_outputs.json` **no se versiona** (`.gitignore`) y se carga en `src/lib/amplify/config.ts`.
- Las variables `NEXT_PUBLIC_*` se **validan con Zod** al arrancar y se **contrastan** con el archivo de salidas (deben coincidir); sirven además para valores que el archivo no incluye (`APP_URL`).
- Esta decisión se confirma en el *spike* de TC-002 (punto abierto OP-18/ADR-011).

### 17.3 Servidor / Lambda

Nombres de tabla/índice y parámetros no secretos por variable de entorno de la función (§10). Sin credenciales estáticas: las Lambdas usan su rol IAM.

---

## 18. Ambientes, despliegue y CI/CD

### 18.1 Ambientes (RNF-05)

| Ambiente | Rama | Backend | Datos |
|---|---|---|---|
| Desarrollo | rama de trabajo | *Sandbox* individual (`ampx sandbox`) | Propios, desechables |
| *Staging* | `develop` | Despliegue de rama en Amplify | Propios, de prueba |
| Producción | `main` | Despliegue de rama en Amplify | Propios, reales; PITR activado |

Recomendado (OP-17): cuenta AWS separada para producción. Cada ambiente ejecuta `seed-catalog` de forma idempotente.

### 18.2 Hosting

Repositorio conectado a Amplify Hosting; rama de despliegue configurada; build con `npm ci` → verificaciones → `next build`; SSR verificado; variables públicas configuradas; dominio propio y HTTPS; revisión de logs. **Usar la documentación de Amplify Gen 2 y de Amplify Hosting** (OP-18).

### 18.3 Pipeline (documento §13.5)

1. Rama de trabajo → implementar un bloque funcional.
2. **Pruebas locales y de PR:** `lint`, `tsc --noEmit`, `check:pins`, `check:env`, unitarias, integración de autorización contra *sandbox*.
3. *Commit* y *merge* a `develop`.
4. Amplify ejecuta build y despliega a *staging*.
5. Pruebas e2e y de seguridad en *staging*.
6. Promoción a producción (`main`) tras aprobar la lista de verificación de entrega (requisitos §7.3).

---

## 19. Observabilidad

- Logs JSON con `requestId`, `field`, `userId` (sin PII) y resultado; nivel por ambiente.
- Retención de logs (propuesta: 30 días en no-producción, 90 días en producción).
- **Alarmas** CloudWatch: errores y *throttles* de Lambda, `5xx`/latencia de AppSync, *throttling* de DynamoDB, antigüedad de iterador del *stream*, tasa de rebote/queja de SES, mensajes en DLQ.
- Métricas de negocio desde `MetricSnapshot` (REQ-18.7).
- Auditoría administrativa consultable (`AdminAuditLog`).

---

## 20. Estrategia de pruebas

| Nivel | Qué cubre | Herramienta |
|---|---|---|
| Unitarias | Esquemas Zod, máquinas de estado, puntuación de matching, construcción de claves canónicas | Vitest |
| Integración (backend) | Reglas de autorización (matriz §8.3), handlers contra *sandbox*, proyecciones públicas | Vitest + usuarios de prueba Cognito (A, B, ADMIN) |
| Concurrencia | Doble aceptación, doble confirmación, doble valoración, propuestas duplicadas simultáneas | Scripts paralelos contra *sandbox*/*staging* |
| E2E | Registro → perfil → oferta → coincidencia → propuesta → negociación → acuerdo → confirmación → valoración | Playwright (móvil y escritorio) |
| Seguridad | CS-01…CS-10 | Automatizadas en CI + revisión manual previa al piloto |
| Responsive / accesibilidad | Vistas clave en móvil/tablet/escritorio; revisión de contraste y teclado | Playwright + auditoría manual |

Una tarea no se marca completada sin **implementación + prueba + validación** (RNF-09).

---

## 21. Riesgos y mitigaciones

| # | Riesgo | Mitigación |
|---|---|---|
| R1 | Incompatibilidad Amplify ↔ Next.js tras actualizaciones (RT-01) | *Spike* inicial, *pins* exactos, `check:pins`, bot sin *bumps* de `next`, ADR para migrar |
| R2 | Documentación mezclada de dos productos "Amplify" (Gen 2 vs. nuevo Amplify con Postgres) | Usar solo documentación Gen 2/Hosting; anotar fuentes en los ADR |
| R3 | Consultas ineficientes por diseño de índices tardío (RT-02) | *Gate* de aprobación de `docs/data-model.md` antes de E4/E5 |
| R4 | Escritura directa de campos protegidos por clientes | Operaciones de escritura deshabilitadas; todo vía handlers (ADR-004) |
| R5 | Fuga de datos privados en consultas públicas | Proyecciones públicas fijas, CS-07, revisión en cada tipo nuevo |
| R6 | Carreras en aceptación/confirmación/valoración | Transacciones, condiciones, versión, claves deterministas, pruebas de concurrencia |
| R7 | Dependencias circulares *function ↔ data* en CDK | `resourceGroupName: 'data'`; probar en *sandbox* temprano |
| R8 | Correos no entregables (SES en *sandbox*, dominio sin verificar) | Salir de *sandbox*, SPF/DKIM, monitoreo de rebotes (OP-16) |
| R9 | Costo de `FilterExpression` por palabra clave | Consultas acotadas y paginadas; revisar al crecer; evaluar búsqueda dedicada posteriormente |
| R10 | Propuestas cruzadas simultáneas | Clave canónica con participantes ordenados (§12.1) |
| R11 | Región sin algún servicio requerido (Hosting SSR, SES, Cognito) | Decidir y validar la región en E1 (OP-15) |
| R12 | Tokens vigentes de usuarios suspendidos | `assertActiveUser` en cada mutación + `GlobalSignOut` |

---

## 22. Trazabilidad requisitos → diseño

| Requisito | Secciones de diseño |
|---|---|
| RT-01 | §1.1, ADR-001, §3, §18, §21 (R1) |
| RT-02 | ADR-002, §6, §7, §21 (R3, R9) |
| RT-03 | ADR-003, §10, §15, §17 |
| RT-04 | §5, §18 |
| REQ-01 | §15.1, §16.2 |
| REQ-02, REQ-03 | §6.3, §8, §10 (`catalog`), §15.2 |
| REQ-04 – REQ-07 | §6.3, §7, §9, §11.1 |
| REQ-08 | §14 |
| REQ-09 – REQ-13 | §11.2–11.4, §12 |
| REQ-14 | §12.4, ADR-010 |
| REQ-15, REQ-18 | §10 (`moderation`), §12.5, §6.4 |
| REQ-16 | §13, ADR-008 |
| REQ-17 | §15.2, ADR-009 |
| REQ-19, REQ-20 | §16 |
| REQ-21 | §15.3 |
| RNF-01 – RNF-04 | §8, §10, §12 |
| RNF-05 – RNF-10 | §17, §18, §19, §20 |
