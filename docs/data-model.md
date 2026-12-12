# TalentoCircular — Modelo de datos (gate AT-2)

> **Estado:** APROBADO (PR #9). Aprobado por: tylsonb · Fecha: 2026-12-12.
> **Fuente:** `design.md` §6 (modelo), §7 (índices y patrones), §8 (autorización), §11–§12 (estados y transacciones).
> **Regla:** ningún modelo de Amplify Data se escribe antes de aprobar este documento. Cualquier patrón de acceso nuevo se agrega **aquí primero** (design §7).

---

## 1. Decisiones que fija este documento

| ID | Decisión | Estado |
|---|---|---|
| OP-01 | Estados de **Needs** = mismos que Offers: `DRAFT`, `ACTIVE`, `PAUSED`, `CLOSED`, `MODERATED` | Propuesto (valor por defecto del spec) |
| OP-02 | Modalidad: `ONLINE`, `IN_PERSON`, `HYBRID` | Propuesto |
| OP-09 | `firstName` y `lastName` **privados**; el perfil público usa `displayName` | Propuesto |
| OP-13 | Archivos: JPEG/PNG/WebP, máx. 5 MB | Propuesto (se aplica en TC-039) |
| DM-01 | Una tabla por modelo (ADR-002), facturación **bajo demanda** (`PAY_PER_REQUEST`) | Propuesto |
| DM-02 | **PITR activado en *staging* y producción**; desactivado en *sandbox* (TC-005.6) | Propuesto |
| DM-03 | Las Lambdas escriben en DynamoDB **directamente** (SDK + IAM), no a través de AppSync; por eso escriben también `createdAt`, `updatedAt` y `__typename` (ver §6) | Propuesto |
| DM-04 | Reglas *owner* con `identityClaim('sub')`: los campos de propietario guardan el **`sub` plano** (no el formato por defecto `sub::username` de Amplify) | Propuesto |
| DM-05 | Nuevos patrones AP-17…AP-21 (ver §5) que el diseño no listaba y que el MVP necesita | **Requiere aprobación** |

---

## 2. Convenciones

- `id`: UUID v4 generado por el *handler*, salvo los modelos con **clave determinista** (§3, marcados ⚷).
- Fechas: ISO-8601 UTC (`AWSDateTime`). Fechas sin hora (`deadline`, `dueDate`): `AWSDate` (`YYYY-MM-DD`).
- `version`: entero ≥ 1; se incrementa en **cada** cambio de estado o edición; toda escritura condicional compara `version = :esperada` (§12 del diseño).
- Claves de orden compuestas como **atributos explícitos** escritos por el *handler*:
  - `gsiStatusCreated` = `<status>#<createdAt>` (Offers, Needs)
  - `gsiStatusUpdated` = `<status>#<updatedAt>` (ExchangeProposals, ExchangeAgreements)
  Se recalculan en **la misma escritura** que cambia `status` o `updatedAt`.
- `searchText`: `título + " " + descripción` en minúsculas, sin tildes (NFD + eliminar diacríticos), espacios colapsados.
- Identidad: el mismo `sub` de Cognito en `ownerId`, `senderId`, `receiverId`, `participant*Id`, `reviewerId`, `recipientId`, `adminId`…
- Leyenda de las tablas: **R** = obligatorio · *priv* = nunca sale en proyecciones públicas · **H** = solo lo escribe el *handler* (el cliente nunca lo envía) · **+** = atributo añadido por el diseño.

---

## 3. Enumeraciones

| Enum | Valores |
|---|---|
| `Modality` | `ONLINE`, `IN_PERSON`, `HYBRID` |
| `UserStatus` | `ACTIVE`, `SUSPENDED` |
| `PublicationStatus` | `DRAFT`, `ACTIVE`, `PAUSED`, `CLOSED`, `MODERATED` |
| `BusinessStatus` | `ACTIVE`, `INACTIVE`, `MODERATED` |
| `ProposalStatus` | `PENDING`, `NEGOTIATING`, `ACCEPTED`, `REJECTED`, `CANCELLED` |
| `AgreementStatus` | `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `DISPUTED` |
| `ConfirmationType` | `COMMITMENT_FULFILLED` |
| `ReportStatus` | `OPEN`, `IN_REVIEW`, `RESOLVED`, `DISMISSED` |
| `ReportReason` | `SPAM`, `INAPPROPRIATE_CONTENT`, `FRAUD_OR_MISLEADING`, `NON_COMPLIANCE`, `HARASSMENT`, `OTHER` |
| `ResolutionAction` | `DISMISS`, `RESUME_AGREEMENT`, `CANCEL_AGREEMENT`, `MODERATE_PUBLICATION`, `SUSPEND_USER` |
| `NotificationEvent` | `PROPOSAL_RECEIVED`, `PROPOSAL_CHANGES_REQUESTED`, `PROPOSAL_ACCEPTED`, `PROPOSAL_REJECTED`, `PROPOSAL_CANCELLED`, `AGREEMENT_CREATED`, `AGREEMENT_STARTED`, `COUNTERPART_CONFIRMED`, `AGREEMENT_COMPLETED`, `CANCELLATION_REQUESTED`, `AGREEMENT_CANCELLED`, `AGREEMENT_DISPUTED`, `REVIEW_RECEIVED`, `PUBLICATION_MODERATED`, `ACCOUNT_SUSPENDED`, `REPORT_RESOLVED` |
| `EmailStatus` | `PENDING`, `SENT`, `SKIPPED`, `FAILED` |

---

## 4. Modelos

### 4.1 Users — clave `id` (= `sub`, ADR-006)

| Atributo | Tipo | Notas |
|---|---|---|
| `id` | ID **R** H | = `sub` del token (`createMyProfile` lo fuerza) |
| `cognitoSub` | String **R** H | = `sub`; **campo de propietario** de la regla *owner* (DM-04) |
| `firstName`, `lastName` | String **R** *priv* | OP-09 |
| `displayName` | String **R** | 2–60 |
| `email` | AWSEmail **R** *priv* H | tomado del token, no del cliente |
| `phone` | String *priv* + | opcional; solo vía `getCounterpartContact` |
| `avatarKey` | String | `avatars/<identityId>/<archivo>` (§7.3) |
| `bio` | String | ≤ 500 |
| `city`, `commune` | String | |
| `countryCode` | String **R** | `CL` |
| `modality` | Modality + | |
| `portfolioUrl` | AWSURL + | `http`/`https` |
| `status` | UserStatus **R** H | `ACTIVE` al crear |
| `profileCompleted` | Boolean **R** H + | calculado por el *handler* |
| `ratingCount`, `ratingSum`, `fulfillmentSum`, `communicationSum`, `completedExchanges` | Int **R** H + | contadores atómicos (ADR-010), inician en 0 |
| `version` | Int **R** H + | |
| `createdAt`, `updatedAt` | AWSDateTime **R** H | |

### 4.2 BusinessProfiles — clave `id`

`ownerId` **R** H · `name` **R** (2–80) · `description` (≤ 1000) · `categoryId` **R** · `logoKey` · `website` (AWSURL) · `city`, `commune` · `status` BusinessStatus **R** H · `version` **R** H + · `createdAt`, `updatedAt` **R** H.

### 4.3 Categories — clave `id`

`name` **R** · `slug` **R** (único; lo garantiza el *seed*/admin) · `description` · `parentId` · `isActive` Boolean **R** · `scope` String **R** H + (constante `ALL`) · `createdAt`, `updatedAt`.

### 4.4 Skills — clave `id`

`categoryId` **R** · `name` **R** · `slug` **R** · `description` · `isActive` Boolean **R** · `createdAt`, `updatedAt`.

### 4.5 Offers — clave `id`

| Atributo | Tipo | Notas |
|---|---|---|
| `ownerId` | ID **R** H | `sub` |
| `businessId` | ID | negocio propio (validado en *handler*) |
| `skillId` | ID **R** | |
| `categoryId` | ID **R** H + | denormalizado desde la habilidad |
| `title` | String **R** | 5–120 |
| `description` | String **R** | 20–2000 |
| `modality` | Modality **R** | |
| `city`, `commune` | String | `city` obligatorio si `modality ≠ ONLINE` |
| `estimatedHours` | Float **R** | > 0 y ≤ 500 |
| `availability` | String | |
| `requirements` | String | ≤ 1000 |
| `status` | PublicationStatus **R** H | `DRAFT` o `ACTIVE` al crear |
| `searchText` | String **R** H + | §2 |
| `gsiStatusCreated` | String **R** H + | `status#createdAt` |
| `moderationReason` | String H + *priv* | |
| `version` | Int **R** H + | |
| `createdAt`, `updatedAt` | AWSDateTime **R** H | |

### 4.6 Needs — clave `id`

Igual que Offers, cambiando `estimatedHours`/`availability`/`requirements` por: `expectedHours` Float **R** (> 0 y ≤ 500) · `deadline` AWSDate **R** (≥ hoy al crear/editar).

### 4.7 ExchangeProposals — clave `id`

`senderId` **R** H · `receiverId` **R** · `senderOfferId` · `receiverOfferId` · `requestedNeedId` · `message` (≤ 1000) · `proposedTerms` AWSJSON **R** (design §6.5, validado con Zod) · `status` ProposalStatus **R** H · `participantIds` [ID] **R** H + (`[senderId, receiverId]`) · `currentRevision` Int **R** H + · `gsiStatusUpdated` **R** H + · `lockKey` String **R** H + · `version` **R** H + · `createdAt`, `updatedAt` **R** H.

### 4.8 ProposalRevisions — clave `id`

`proposalId` **R** · `version` Int **R** (nº de revisión, 1…n) · `terms` AWSJSON **R** · `changedBy` ID **R** · `acceptedBySender`, `acceptedByReceiver` Boolean **R** · `participantIds` [ID] **R** + · `createdAt` **R**. Inmutable salvo los dos indicadores de aceptación.

### 4.9 ExchangeAgreements — clave ⚷ `agr_<proposalId>`

`proposalId` **R** · `participantAId` (emisor), `participantBId` (receptor) **R** · `termsSnapshot` AWSJSON **R** (inmutable) · `termsHash` **R** + (SHA-256 del JSON canónico) · `status` AgreementStatus **R** · `acceptedAt` **R**, `startedAt`, `completedAt` · `participantIds` **R** + · `confirmedByA`, `confirmedByB` Boolean **R** + · `cancellationRequestedBy`, `cancellationReason` + · `contactSharedByA`, `contactSharedByB` Boolean **R** + · `gsiStatusUpdated` **R** + · `version` **R** + · `createdAt`, `updatedAt` **R**. Todo H.

### 4.10 ExchangeConfirmations — clave ⚷ `<agreementId>#<participantId>`

`agreementId` **R** · `participantId` **R** · `confirmationType` **R** · `notes` (≤ 500) · `participantIds` **R** + · `confirmedAt` **R**. Inmutable.

### 4.11 Reviews — clave ⚷ `<agreementId>#<reviewerId>`

`agreementId` **R** · `reviewerId` **R** · `reviewedUserId` **R** · `rating`, `fulfillmentRating`+, `communicationRating`+ Int **R** (1–5) · `comment` (≤ 1000; público, OP-10) · `createdAt` **R**. Inmutable.

### 4.12 Reports — clave `id`

`reporterId` **R** H *priv* (nunca visible para el reportado) · `reportedUserId` · `agreementId` · `offerId` · `needId` + · `reason` ReportReason **R** · `description` **R** (≤ 2000) · `status` ReportStatus **R** H · `resolution` · `resolutionAction` + · `resolvedBy` · `resolvedAt` · `version` **R** + · `createdAt`, `updatedAt` **R**. Al menos uno de `reportedUserId`/`agreementId`/`offerId`/`needId`.

### 4.13 Notifications — clave ⚷ `<eventId>#<recipientId>`

`recipientId` **R** · `eventType` NotificationEvent **R** · `title` **R** · `body` **R** (sin datos de contacto) · `resourceType`, `resourceId` · `readAt` · `emailStatus` EmailStatus **R** + · `emailSentAt` + · `createdAt` **R**. *Stream* de DynamoDB activado (`NEW_IMAGE`) para la Lambda `notifications` (ADR-008, se habilita en E6).

### 4.14 Modelos técnicos (ADR-007) — sin acceso de clientes

| Modelo | Clave | Atributos |
|---|---|---|
| **UniquenessLock** | ⚷ `id` = clave canónica (design §12.1): `PROPOSAL#<sub menor>#<sub mayor>#<pubs ordenadas>` | `resourceType`, `resourceId`, `createdAt` |
| **AdminAuditLog** | `id` UUID | `adminId`, `action`, `targetType`, `targetId`, `reason`, `details` AWSJSON, `createdAt` |
| **MetricSnapshot** | ⚷ `id` = `YYYY-MM-DD` | `metrics` AWSJSON, `createdAt` |

---

## 5. Índices secundarios (GSI)

Proyección `ALL` en todos (volumen de piloto; simplifica las Lambdas). Los nombres de la columna "Nombre" son los que se declaran con `.name(...)` en `secondaryIndexes`; los nombres físicos se leen de CDK y llegan a las Lambdas por variable de entorno (TC-005.5).

| Modelo | Nombre | PK | SK | Uso |
|---|---|---|---|---|
| Users | `byStatus` | `status` | `createdAt` | AP-16, AP-19 |
| BusinessProfiles | `byOwner` | `ownerId` | `createdAt` | AP-02b |
| Categories | `byScope` | `scope` | `name` | AP-17 |
| Skills | `byCategory` | `categoryId` | `name` | AP-18 |
| Offers / Needs | `byOwner` | `ownerId` | `createdAt` | AP-02 |
| Offers / Needs | `byCategoryStatus` | `categoryId` | `gsiStatusCreated` | AP-03, AP-05, AP-06, AP-15 |
| Offers / Needs | `byCityStatus` | `city` | `gsiStatusCreated` | AP-04 |
| Offers / Needs | `byStatus` | `status` | `createdAt` | AP-16, AP-20 |
| ExchangeProposals | `bySender` | `senderId` | `createdAt` | AP-07 |
| ExchangeProposals | `byReceiverStatus` | `receiverId` | `gsiStatusUpdated` | AP-08 |
| ProposalRevisions | `byProposal` | `proposalId` | `version` | AP-09 |
| ExchangeAgreements | `byParticipantA` | `participantAId` | `gsiStatusUpdated` | AP-10 |
| ExchangeAgreements | `byParticipantB` | `participantBId` | `gsiStatusUpdated` | AP-10 |
| ExchangeAgreements | `byStatus` | `status` | `updatedAt` | AP-16 |
| ExchangeConfirmations | `byAgreement` | `agreementId` | `confirmedAt` | AP-11 |
| Reviews | `byReviewedUser` | `reviewedUserId` | `createdAt` | AP-12 |
| Reviews | `byAgreement` | `agreementId` | `createdAt` | AP-11 |
| Reports | `byStatus` | `status` | `createdAt` | AP-14 |
| Notifications | `byRecipient` | `recipientId` | `createdAt` | AP-13 |
| AdminAuditLog | `byAdmin` | `adminId` | `createdAt` | AP-21 |
| AdminAuditLog | `byTarget` | `targetId` | `createdAt` | AP-21 |

Total: 25 GSI (límite de DynamoDB: 20 por tabla; el máximo aquí es 4 por tabla).

---

## 6. Patrones de acceso

Ninguno usa `Scan`. Cada AP tendrá una consulta de prueba en TC-005 (verificación del gate).

| AP | Pantalla / operación | Consulta | Índice | Resuelve |
|---|---|---|---|---|
| AP-01 | Mi perfil (`getMyProfile`) | `GetItem id = sub` | tabla Users | AppSync *owner* |
| AP-02 | Mis ofertas / necesidades | `Query ownerId = sub` (desc) | `byOwner` | AppSync *owner* |
| AP-02b | Mis negocios | `Query ownerId = sub` | BusinessProfiles `byOwner` | AppSync *owner* |
| AP-03 | Explorar por categoría | `Query categoryId, begins_with(gsiStatusCreated,'ACTIVE#')` desc, `Limit 20` | `byCategoryStatus` | `catalog` |
| AP-04 | Explorar por ciudad | `Query city, begins_with('ACTIVE#')` + filtro `commune`/`modality` | `byCityStatus` | `catalog` |
| AP-05 | Explorar sin filtro | *Fan-out* paralelo AP-03 por categoría activa; mezcla por fecha; cursor = mapa `categoryId → LastEvaluatedKey` (base64) | `byCategoryStatus` | `catalog` |
| AP-06 | Palabra clave | AP-03/04/05 + `contains(searchText, :kw)` sobre páginas acotadas (máx. 50 leídos por página) | ídem | `catalog` |
| AP-07 | Propuestas enviadas | `Query senderId = sub` desc | `bySender` | AppSync participantes |
| AP-08 | Propuestas recibidas | `Query receiverId = sub [, begins_with(gsiStatusUpdated, :status)]` | `byReceiverStatus` | AppSync participantes |
| AP-09 | Revisiones de una propuesta | `Query proposalId` asc | `byProposal` | AppSync participantes |
| AP-10 | Mis acuerdos | `Query participantAId` ‖ `Query participantBId` (mismo filtro de estado), se combinan por `updatedAt` | `byParticipantA/B` | AppSync participantes |
| AP-11 | Confirmaciones / valoraciones de un acuerdo | `Query agreementId` | `byAgreement` | AppSync / `agreements` |
| AP-12 | Valoraciones de un usuario | `Query reviewedUserId` desc | `byReviewedUser` | `catalog` (público) |
| AP-13 | Mis notificaciones | `Query recipientId = sub` desc, `Limit 20` | `byRecipient` | AppSync destinatario |
| AP-14 | Cola de reportes | `Query status = OPEN | IN_REVIEW` | Reports `byStatus` | `moderation` |
| AP-15 | Candidatos de coincidencia | AP-03 por cada categoría de las publicaciones activas del usuario | `byCategoryStatus` | `matching` |
| AP-16 | Listados de admin (usuarios, publicaciones, acuerdos) | `Query status` | `byStatus` | `moderation` |
| **AP-17** *(nuevo)* | Listar categorías y resolver `/categorias/[slug]` | `Query scope = 'ALL'` y búsqueda del `slug` en memoria (tabla de decenas de filas; se cachea en la página) | `byScope` | `catalog` / AppSync invitado |
| **AP-18** *(nuevo)* | Habilidades de una categoría (selector dependiente) | `Query categoryId` | Skills `byCategory` | AppSync invitado |
| **AP-19** *(nuevo)* | `listPublicProfiles` | `Query status = 'ACTIVE'` desc + filtro `profileCompleted = true` | Users `byStatus` | `catalog` |
| **AP-20** *(nuevo)* | Cierre diario de necesidades vencidas (OP-14) | `Query status = 'ACTIVE'` + filtro `deadline < hoy` (tarea programada, fuera del camino del usuario) | Needs `byStatus` | `moderation` (E7) |
| **AP-21** *(nuevo)* | Auditoría por admin u objetivo | `Query adminId` / `Query targetId` | AdminAuditLog `byAdmin/byTarget` | `moderation` |
| — | Lecturas por clave (`getOffer`, `getNeed`, `getProposal`, `getAgreement`, `getPublicBusinessProfile`, `getMatchDetails`, `getUserRatingSummary`, `assertActiveUser`) | `GetItem` / `BatchGetItem` | tabla | según §9.1 del diseño |

**Fuera del MVP (no soportado sin nuevo AP):** búsqueda de usuarios por correo en el panel admin (se usa `ListUsers` de Cognito con filtro `email`), búsqueda textual avanzada (RT-02.5), conteo de no leídas en servidor (el cliente cuenta sobre la primera página).

---

## 7. Autorización por modelo (AppSync)

Todas las **mutaciones y suscripciones autogeneradas se deshabilitan** en los 13 modelos de negocio (`disableOperations(['mutations', 'subscriptions'])`, ADR-004). Las reglas siguientes aplican solo a lecturas.

| Modelo | Regla de lectura (Amplify Gen 2) |
|---|---|
| Users | `allow.ownerDefinedIn('cognitoSub').identityClaim('sub').to(['read'])`, `allow.group('ADMIN').to(['read'])` |
| BusinessProfiles, Offers, Needs | `allow.ownerDefinedIn('ownerId').identityClaim('sub').to(['read'])`, `allow.group('ADMIN').to(['read'])` |
| ExchangeProposals, ProposalRevisions, ExchangeAgreements, ExchangeConfirmations | `allow.ownersDefinedIn('participantIds').identityClaim('sub').to(['read'])`, `allow.group('ADMIN').to(['read'])` |
| Reviews | `allow.ownerDefinedIn('reviewerId')…`, `allow.ownerDefinedIn('reviewedUserId')…` (ambas `identityClaim('sub')`, `read`), `allow.group('ADMIN').to(['read'])` |
| Reports | `allow.group('ADMIN').to(['read'])` |
| Notifications | `allow.ownerDefinedIn('recipientId').identityClaim('sub').to(['read'])` |
| Categories, Skills | `allow.guest().to(['read'])`, `allow.authenticated().to(['read'])` |
| UniquenessLock, AdminAuditLog, MetricSnapshot | Sin reglas de cliente; además `disableOperations(['queries','mutations','subscriptions'])` |

Las Lambdas acceden con **IAM por tabla/índice** (design §10, TC-006), no con estas reglas.

### 7.1 Riesgos a validar en *sandbox* (TC-005.4)

1. **`ownersDefinedIn` (lista) + índice secundario:** confirmar que las consultas por `bySender`/`byParticipantA` filtran por propietario. *Fallback* acordado en el diseño: lecturas de propuestas/acuerdos vía Lambda.
2. **Modelos técnicos sin operaciones:** confirmar que Amplify acepta un modelo con todas las operaciones deshabilitadas. *Fallback:* declarar esas 3 tablas como `TableV2` de CDK en `backend.ts`.
3. **Campos de propietario escritos por Lambda:** como el cliente nunca escribe, el *handler* debe guardar el `sub` plano (DM-04); una prueba del *harness* lo verifica.

### 7.2 Campos protegidos

El cliente **nunca** envía: `id` (salvo claves deterministas calculadas en servidor), `ownerId`/`senderId`/`cognitoSub`/`email`, `status`, `version`, contadores, `gsi*`, `searchText`, `participantIds`, `termsHash`, `moderationReason`, `createdAt`/`updatedAt`. Los esquemas Zod de entrada no los incluyen.

### 7.3 Claves de archivos (OP-13, TC-039)

Amplify Storage usa como `{entity_id}` el **Identity ID** del *identity pool* (no el `sub`). `avatarKey`/`logoKey` se validan por **formato** (`avatars/<identityId>/<uuid>.(jpg|png|webp)`); las reglas de Storage impiden escribir en el prefijo ajeno. Riesgo residual aceptado: un usuario podría referenciar una imagen pública de otro (sin exposición de datos privados).

---

## 8. Escritura desde Lambda (DM-03)

- Toda escritura incluye `__typename` (= nombre del modelo), `createdAt`, `updatedAt` (obligatorios en el esquema GraphQL generado; sin ellos las lecturas por AppSync fallan).
- Transacciones `TransactWriteItems` con `ClientRequestToken` derivado de la operación (idempotencia, ventana de 10 min) y `ConditionExpression` por ítem; reintento máx. 3 ante conflicto (design §12).
- Claves deterministas (⚷) + `attribute_not_exists(id)` garantizan: un acuerdo por propuesta, una confirmación por participante, una valoración por participante y acuerdo, una notificación por evento y destinatario, una propuesta activa por par/publicaciones.

---

## 9. Lista de verificación para aprobar

- [ ] OP-01, OP-02, OP-09, OP-13 aceptados con los valores de §1.
- [ ] DM-01…DM-04 aceptados (bajo demanda, PITR en staging/prod, escritura directa desde Lambda, `sub` plano en propietarios).
- [ ] Nuevos patrones **AP-17…AP-21** aceptados (DM-05).
- [ ] Riesgos de §7.1 y sus *fallbacks* aceptados.
- [ ] Riesgo residual de §7.3 aceptado.

**Aprobado por:** ______  **Fecha:** ______
