# Seguridad — TalentoCircular

**Estado:** vigente para Entrega 3 (backend de datos).
Ver también `docs/data-model.md` §7/§8 (reglas de acceso y convenciones de escritura) y `docs/design.md` §10.

## 1. Matriz IAM Lambda → DynamoDB (TC-006.2)

Todas las funciones viven en `amplify/functions/` con `resourceGroupName: 'data'`
y reciben permisos por `PolicyStatement` explícitos en `amplify/backend.ts`
(sin `grantReadWriteData`, sin `*` en actions ni resources; cada índice consultado
agrega `…/index/<gsi>` al ARN del recurso).

- **read** = `dynamodb:GetItem`, `dynamodb:BatchGetItem`, `dynamodb:Query`
- **write** = read + `dynamodb:PutItem`, `dynamodb:UpdateItem`, `dynamodb:DeleteItem`, `dynamodb:ConditionCheckItem` (cubre `TransactWriteItems`)

| Función | Tabla | Acceso | Índices (GSI) |
|---|---|---|---|
| catalog | Users | write | byStatus |
| catalog | BusinessProfiles | write | byOwner |
| catalog | Offers | write | byCategoryStatus, byStatus |
| catalog | Needs | write | byCategoryStatus, byStatus |
| catalog | Categories | read | byScope |
| catalog | Skills | read | byCategory |
| catalog | Reviews | read | byReviewedUser, byAgreement |
| matching | Offers | read | byCategoryStatus, byOwner |
| matching | Needs | read | byCategoryStatus, byOwner |
| matching | Users | read | — |
| proposals | Offers, Needs, Users | read | — |
| proposals | ExchangeProposals | write | bySender, byReceiverStatus |
| proposals | ProposalRevisions | write | byProposal |
| proposals | UniquenessLock | write | — |
| proposals | ExchangeAgreements | write | — |
| proposals | Notifications | write | — |
| agreements | ExchangeAgreements | write | byParticipantA, byParticipantB, byStatus |
| agreements | ExchangeConfirmations | write | byAgreement |
| agreements | Reviews | write | byReviewedUser |
| agreements | Reports | write | — |
| agreements | Notifications | write | — |
| agreements | Users | write | — |
| notifications | Notifications | write | byRecipient |
| notifications | Users | read | — |
| moderation | Users | write | byStatus |
| moderation | Offers, Needs | write | byStatus |
| moderation | Reports | write | byStatus |
| moderation | Categories | write | byScope |
| moderation | Skills | write | byCategory |
| moderation | ExchangeAgreements | read | byStatus |
| moderation | AdminAuditLog | write | byAdmin, byTarget |
| moderation | MetricSnapshot | write | — |

Notas:

- `matching` es **read-only** por diseño (§10): la verificación negativa
  (`iam simulate-principal-policy`) está en `tests/authz/`.
- `agreements` tiene write en `Users` para actualizar contadores/ratings
  al cerrar intercambios (data-model §4.11); `catalog` tiene write en
  Offers/Needs para el alta/baja de publicaciones propias (TC-011+).
- `proposals` tiene write en `UniquenessLock` (incl. `DeleteItem` al
  liberar locks) y en `ExchangeAgreements`/`Notifications` porque la
  aceptación crea el acuerdo y avisa a ambas partes en una transacción.
- `moderation` además recibe `cognito-idp:AdminDisableUser`,
  `AdminEnableUser`, `AdminUserGlobalSignOut` **solo** sobre el ARN del
  user pool del backend.
- Las tablas técnicas (`UniquenessLock`, `AdminAuditLog`, `MetricSnapshot`)
  no tienen acceso desde ningún cliente: en el esquema están con todas las
  operaciones deshabilitadas (`disableOperations(['queries','mutations','subscriptions'])`)
  y una regla `allow.group('ADMIN')` residual requerida por Amplify para
  compilar el modelo.

### Variables de entorno por función

Cada función recibe solo los `*_TABLE` de las tablas que usa (nombres reales
leídos de `backend.data.resources.tables`), más `STAGE` (nombre del stack) y
`LOG_LEVEL`. `moderation` recibe además `USER_POOL_ID`. Ninguna recibe
secretos ni credenciales.

## 2. Dependencia circular data ↔ functions

Las funciones se declaran con `resourceGroupName: 'data'` para que Amplify las
co-ubique en el stack de datos y las operaciones personalizadas
(`a.handler.function(catalog)`) puedan referenciarlas sin crear una dependencia
circular entre stacks (schema → función → tabla del mismo stack). Las funciones
**no** acceden por GraphQL: acceden a DynamoDB directo vía IAM, por lo que no
necesitan `data` en su `resourceGroupName` para permisos de AppSync.

## 3. PITR (DM-02)

`backend.ts` habilita `pointInTimeRecoveryEnabled` en
`backend.data.resources.cfnResources.amplifyDynamoDbTables` solo cuando el
contexto CDK `amplify-backend-type !== 'sandbox'` (deploys de rama: staging /
producción). En sandbox queda `DISABLED` — decisión deliberada: el sandbox es
descartable y PITR encarece/atrdiza el ciclo de desarrollo.

## 4. Elementos diferidos (decisiones registradas)

- **SES / envío de correo transaccional** (OP-16): pendiente por decisión del
  usuario; Cognito sigue con remitente por defecto. `notifications` aún no
  recibe permisos `ses:*`.
- **DynamoDB Streams → notifications** (push de notificaciones en tiempo real):
  diferido a E6. Por ahora `notifications` escribe vía Lambda, no vía stream.

## 5. Autorización en AppSync (data-model §7)

- Mutaciones y suscripciones de modelos: deshabilitadas en todos los modelos de
  negocio — toda escritura pasa por operaciones personalizadas en Lambda.
- Reglas de lectura: `ownerDefinedIn(...).identityClaim('sub')` (owners y
  participantIds), `allow.group('ADMIN').to(['read'])`, y lectura
  guest+authenticated solo en Categories/Skills.
- Identidad en Lambda: solo `event.identity` (claim `sub`, `cognito:groups`),
  nunca argumentos del cliente. `route()` en `_shared/handler.ts` aplica
  `assertActiveUser` (Users.status) a ops con `requireProfile`.

## 6. IA generativa (Bedrock, AI Kit)

- `draftPublication` / `draftProposal`: rutas `a.generation()` con Claude Haiku
  4.5 (perfil global), `allow.authenticated()` (sin owner).
- Minimizaci�n de datos: el cliente env�a solo campos p�blicos (t�tulo,
  descripci�n, horas, modalidad, nombre de pila opcional). Nunca email,
  tel�fono, apellidos ni cognitoSub en los argumentos.
- Los prompts del sistema proh�ben al modelo generar precios/dinero y datos
  de contacto. No se registran prompts ni respuestas de IA en los logs.
- El `skillId` devuelto se valida contra el cat�logo real en el cliente; si no
  existe, se ignora. La validaci�n del servidor (Zod + Lambda) no cambia.

## 7. Panel de administraci�n

- `getAdminMetrics`, `listUsersForAdmin`, `listPublicationsForAdmin`,
  `listAgreementsForAdmin`: doble control � `allow.group('ADMIN')` en AppSync
  y `auth: 'admin'` en `route()` (grupo ADMIN desde el token).
- Las vistas admin no exponen email, tel�fono ni nombres/apellidos.
- Conteos de propuestas v�a Scan `COUNT` (MVP, data-model �7.3): solo admin,
  fuera del camino del usuario.
- Retenci�n de logs CloudWatch: 14 d�as en todas las Lambdas.
