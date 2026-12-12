# TalentoCircular — tasks.md

> **Spec-Driven Development · Fase 3 de 3** (`requirements.md` → `design.md` → `tasks.md`)
> **Fuente:** `TALENTOCIRCULAR.docx` v2.0 (backlog TC-001…TC-036 + punto 2) · **Elaborado:** 2026-12-11 · **Estado:** Plan listo para ejecutar
> Cada tarea referencia sus requisitos (`requirements.md`) y secciones de diseño (`design.md`).

---

## 0. Cómo usar este plan

- **Por dónde empezar:** **Entrega 1 (Fundación AWS) y Entrega 2 (Autenticación)**, tal como recomienda el punto 2 del documento. No se inicia lógica de negocio hasta cerrar los *gates* G1 y G2 (RT-05).
- **Marcado:** `[ ]` pendiente · `[~]` en curso · `[x]` completada. Una tarea solo pasa a `[x]` cuando cumple la **Definición de terminado**.
- **IDs:** `TC-001…TC-036` son las del backlog del documento. `TC-037…TC-041` son **tareas nuevas** necesarias para cubrir requisitos que el backlog no mencionaba (marcadas *(nueva)*).
- **Trabajo por bloque funcional:** rama → implementar → probar → *commit* → integrar → Amplify construye → *staging* → pruebas → producción (documento §13.5).

### 0.1 Definición de terminado (aplica a **cada** tarea)

- [ ] **Implementación** completa de interfaz **y** backend/reglas (un módulo solo con UI **no** está terminado).
- [ ] **Pruebas** escritas y pasando (unitarias / integración / e2e según el caso).
- [ ] **Autorización** probada en positivo y negativo (usuario A vs. B, invitado, `USER` vs. `ADMIN`).
- [ ] **Validación** en *sandbox*/*staging* (demostración del resultado verificable).
- [ ] **Guardarraíles** en verde: `check:pins`, `check:env`, `lint`, `typecheck`.
- [ ] **IAM revisado** si se creó o cambió una Lambda (sin `*`; solo lo necesario).
- [ ] **Documentación** actualizada (`docs/*`, ADR si hubo decisión).

### 0.2 Guardarraíles permanentes del punto 2 (revisar en **cada PR**)

| Guardarraíl | Regla | Cómo se verifica |
|---|---|---|
| **AT-1 · Versiones** | Next.js **15.5.x exacto, ≥ 15.5.15** (referencia 15.5.29). Sin `^`/`~` en `next`, `aws-amplify`, adaptador, backend, CDK, TypeScript. No subir a Next 16 sin ADR | `npm run check:pins` (Anexo A) |
| **AT-2 · Datos** | Tablas por entidad; **ningún** modelo ni consulta nueva sin su patrón de acceso/índice en `docs/data-model.md`; **sin `Scan`** en solicitudes de usuario | Revisión de PR + checklist de índices |
| **AT-3 · Variables y permisos** | Solo `NEXT_PUBLIC_*` de identificadores; **cero** credenciales/secretos en Next.js o repo; privilegios solo en Lambda con IAM mínimo | `npm run check:env` (Anexo A) + revisión IAM |

---

## 1. Mapa de entregas y *gates*

| Entrega | Tareas | *Gate* de salida (resultado verificable) |
|---|---|---|
| **E1 · Fundación AWS** | TC-001, TC-002, TC-007 | **G1:** Next.js desplegado en Amplify (SSR), ADR-001 aprobado, guardarraíles en CI |
| **E2 · Autenticación** | TC-003, TC-008, TC-009, TC-010, TC-013 | **G2:** Cognito registra e identifica usuarios; rutas privadas protegidas |
| **E3 · Backend** | TC-004, TC-005, TC-006, TC-039, TC-011 | **G3:** AppSync y DynamoDB responden; **índices aprobados (AT-2)**; perfil personal de punta a punta; *harness* de autorización |
| **E4 · Marketplace** | TC-012, TC-014, TC-015, TC-016, TC-017, TC-018, TC-019, TC-037 | **G4:** ofertas y necesidades funcionales; CS-01 y CS-07 en verde |
| **E5 · Coincidencias** | TC-020 | **G5:** matching recíproco determinístico demostrable |
| **E6 · Intercambios** | TC-021, TC-022, TC-023, TC-024, TC-025, TC-026, TC-040 | **G6:** propuesta → acuerdo → confirmación bilateral; CS-02, CS-03, CS-06, CS-10 en verde |
| **E7 · Confianza** | TC-027, TC-028, TC-029, TC-030, TC-038 | **G7:** reputación, notificaciones, moderación y administración; CS-04 y CS-05 en verde |
| **E8 · Producción** | TC-031, TC-032, TC-033, TC-034, TC-041, TC-035, TC-036 | **G8:** condiciones de entrega del piloto (requisitos §7.3) |

Dependencias clave: **G2 → E3** · **índices aprobados (TC-004.1) → E4 y E5** · TC-011/TC-012 antes de ofertas · TC-016/017 antes de TC-020 · TC-021→022→023→024 en ese orden · TC-024 antes de TC-027.

---

## 2. Entregas

---

### ENTREGA 1 — Fundación AWS · *Next.js desplegado en Amplify*

- [ ] **TC-001 · Crear proyecto Next.js** — *Req: RT-01, RT-03, RT-06, RNF-09 · Diseño: §3, §5, §15.5*
  - [ ] 001.1 **Preparar entorno:** Node 22 LTS (`.nvmrc`), un solo gestor de paquetes (npm), AWS CLI con perfil por SSO/IAM Identity Center (**sin claves estáticas**), Git.
  - [ ] 001.2 **Decidir y registrar región AWS** (OP-15) y **estrategia de ramas/proveedor Git** (OP-17) en ADR-012. Validar que Amplify Hosting (SSR), Cognito y SES estén disponibles en la región elegida.
  - [ ] 001.3 **Spike de compatibilidad (RT-01.3)** en rama desechable `spike/compat`:
    - Re-verificar versiones (Anexo B) y elegir el último 15.5.x ≥ 15.5.15 (referencia 15.5.29).
    - Comprobar: `next build`; SSR en Hosting; *middleware* en *runtime* **edge**; `createServerRunner` + `fetchAuthSession` en un *Server Component*; cliente Data de servidor; generación de `amplify_outputs.json` en el build.
    - Documentar resultado, versiones exactas y hallazgos en **ADR-001** (incluir la nota de que el adaptador ya admite Next 16 y por qué se mantiene 15.5.x).
  - [ ] 001.4 Crear el proyecto con la versión exacta elegida: TypeScript, Tailwind, ESLint, App Router, carpeta `src/`, alias `@/*` (Anexo B).
  - [ ] 001.5 **Pins exactos:** `.npmrc` (`save-exact=true`), eliminar `^`/`~` de `package.json`, campo `engines`, *lockfile* versionado.
  - [ ] 001.6 Instalar stack (RT-06): `react-hook-form`, `zod`, `@hookform/resolvers`, `lucide-react`; inicializar **shadcn/ui**.
  - [ ] 001.7 Crear la estructura del repositorio (design §5) y copiar `requirements.md`, `design.md`, `tasks.md` a `docs/`; crear `docs/adr/`.
  - [ ] 001.8 Calidad: ESLint, Prettier, `tsc --noEmit`, Vitest; scripts npm `lint`, `typecheck`, `test`, `check:pins`, `check:env`.
  - [ ] 001.9 **Guardarraíles AT-1 y AT-3:** crear `scripts/check-pins.mjs` y `scripts/check-public-env.mjs` (Anexo A); `.gitignore` con `amplify_outputs*` y `.env*`; configurar bot de dependencias para **ignorar `next` (mayor y menor)** y `typescript` mayor.
  - [ ] 001.10 Pipeline de PR (GitHub Actions u equivalente): `npm ci` → `lint` → `typecheck` → `test` → `check:pins` → `check:env`.
  - **Verificación:** el pipeline pasa; **prueba negativa:** cambiar `next` a `^15.5.29` o a `16.x` hace **fallar** `check:pins`; agregar `NEXT_PUBLIC_SECRET_X` hace fallar `check:env`.

- [ ] **TC-002 · Configurar Amplify** — *Req: RT-01, RT-03, RT-04 · Diseño: §4, §17, §18.2*
  - [ ] 002.1 Inicializar backend Amplify Gen 2 (`npm create amplify@latest`) y **fijar exactos** `@aws-amplify/backend`, `@aws-amplify/backend-cli`, `aws-cdk-lib`, `constructs`, `aws-amplify`, `@aws-amplify/adapter-nextjs`.
  - [ ] 002.2 Crear `amplify/backend.ts`, `auth/resource.ts` (mínimo) y `data/resource.ts` (un modelo/consulta de humo sin datos reales).
  - [ ] 002.3 Levantar el *sandbox* personal (`npx ampx sandbox`) y confirmar que genera `amplify_outputs.json` (no versionado).
  - [ ] 002.4 Crear `src/lib/amplify/{config,server,client}.ts` (`Amplify.configure(..., { ssr: true })`, `createServerRunner`, `generateClient`).
  - [ ] 002.5 `src/lib/amplify/env.ts`: validar con Zod las `NEXT_PUBLIC_*` y contrastarlas con `amplify_outputs.json` (ADR-011). Si hay discrepancia, actualizar ADR-011.
  - [ ] 002.6 Conectar el repositorio a **Amplify Hosting**: rama `develop` (staging); `amplify.yml` con `npm ci`, verificaciones y `next build`, y despliegue de backend de rama (`ampx pipeline-deploy`); cargar variables públicas; HTTPS por defecto. **Usar la documentación de Amplify Gen 2 + Hosting** (OP-18).
  - [ ] 002.7 Crear página de humo `/estado` (SSR dinámico) que muestre hora del servidor y versión de la app, **sin datos sensibles**.
  - [ ] 002.8 Registrar en `docs/deployment.md` cualquier recurso creado manualmente y su motivo (RT-04.2).
  - **Verificación:** la URL de *staging* abre por HTTPS, `/estado` responde por SSR, los logs de build y runtime son visibles, el *sandbox* funciona y `amplify_outputs.json` **no** está en Git.

- [ ] **TC-007 · Configurar ambientes** — *Req: RNF-05, RT-04 · Diseño: §18.1*
  - [ ] 007.1 Documentar el flujo de *sandbox* individual (un backend por desarrollador).
  - [ ] 007.2 *Staging* = rama `develop` con backend de rama propio (datos propios).
  - [ ] 007.3 Proteger ramas `develop` y `main` (PR obligatorio + pipeline verde). El ambiente de **producción** se crea y valida en E8 (TC-035).
  - [ ] 007.4 Redactar `docs/deployment.md` v0 (ambientes, ramas, variables, procedimiento de despliegue).
  - **Verificación:** un cambio en `develop` despliega automáticamente a *staging*; el *sandbox* de dos desarrolladores no comparte datos.

> **GATE G1 ✔** — Next.js (versión exacta) desplegado en Amplify con SSR · ADR-001 y ADR-012 aprobados · guardarraíles AT-1/AT-3 en CI.

---

### ENTREGA 2 — Autenticación · *Cognito registra e identifica usuarios*

- [x] **TC-003 · Configurar Cognito** — *Req: REQ-01, RNF-01 · Diseño: §15.1*
  - [x] 003.1 `defineAuth`: inicio de sesión por correo, verificación por código, recuperación de contraseña por correo.
  - [x] 003.2 **Política de contraseñas** (OP-11: mínimo 10, mayúscula, minúscula, número) y `PreventUserExistenceErrors`.
  - [x] 003.3 Grupos **`USER`** y **`ADMIN`**; función `post-confirmation` que agrega a `USER` con permiso mínimo (`AdminAddUserToGroup` solo sobre el User Pool).
  - [x] 003.4 Confirmar que **no existe** ningún atributo personalizado que otorgue roles y que el cliente del *pool* no puede escribir grupos.
  - [~] 003.5 Correo por **SES** en *staging* (identidad verificada; en *sandbox* de SES solo a destinatarios verificados) (OP-16). — *Diferido por decisión del usuario: staging usa el remitente por defecto de Cognito; SES se aborda en TC-035.3 (E8).*
  - [x] 003.6 `scripts/promote-admin.ts`: asignación de `ADMIN` **fuera de la aplicación**, con credenciales de operador; no se despliega con la app.
  - **Verificación:** un usuario de prueba se registra, confirma y queda en `USER`; su token incluye `cognito:groups`.

- [x] **TC-008 · Registro** — *Req: REQ-01.1–01.4 · Diseño: §16.1, §16.4*
  - [x] 008.1 `/registro` y `/confirmar-correo` con React Hook Form + Zod + shadcn/ui, textos en español, accesibles.
  - [x] 008.2 Reenvío de código, mensajes de error mapeados (código inválido/vencido, correo existente sin revelar datos).
  - [x] 008.3 Pruebas: validaciones (unitarias); e2e de registro con confirmación automatizada en *sandbox* (`AdminConfirmSignUp` solo en pruebas).
  - **Verificación:** CA-01 (parte registro).

- [x] **TC-009 · Login** — *Req: REQ-01.5, 01.6, 01.8 · Diseño: §16.2*
  - [x] 009.1 `/iniciar-sesion`, cierre de sesión, estado de sesión en la cabecera.
  - [x] 009.2 Lectura de sesión **en servidor** (`getCurrentUser`/`fetchAuthSession` con `runWithAmplifyServerContext`) y en cliente.
  - [x] 009.3 Renovación automática de tokens; si falla, redirigir al login.
  - [x] 009.4 `safeRedirectPath()` para el parámetro `next` (solo rutas internas relativas; **prueba de *open redirect***).
  - [x] 009.5 Manejo del caso "correo sin confirmar" (REQ-01.4).
  - **Verificación:** CA-01 completo; sesión visible en componentes de servidor y cliente.

- [x] **TC-010 · Recuperación de contraseña** — *Req: REQ-01.7*
  - [x] 010.1 `/recuperar-contrasena` y `/restablecer-contrasena` (código + nueva contraseña con la política vigente).
  - [x] 010.2 Respuesta uniforme que no revele si el correo existe.
  - **Verificación:** recuperación completa en *staging*; el login funciona con la contraseña nueva.

- [x] **TC-013 · Rutas privadas** — *Req: REQ-01.9, 01.10, RNF-01 · Diseño: §16.2*
  - [x] 013.1 `src/middleware.ts` en **runtime edge** (Next 15.5.x) con `matcher` para `(dashboard)` y `admin`; redirección a `/iniciar-sesion?next=…`.
  - [x] 013.2 `requireUser()` y `requireAdmin()` en layouts, *Server Actions* y rutas `api/` (**el middleware no es la única barrera**).
  - [x] 013.3 Páginas marcador `/dashboard`, `/onboarding` (el perfil real llega en TC-011) y `/admin`.
  - [x] 013.4 Pruebas: sin sesión → redirige; `USER` en `/admin` → denegado; token manipulado/vencido → denegado; **CS-04 (parte frontend)**: no existe vía en la UI/API de Cognito para cambiar el propio grupo.
  - **Verificación:** CA-17.

> **GATE G2 ✔** — Cognito registra, confirma, autentica y recupera · rutas privadas protegidas en middleware **y** servidor · pruebas de acceso en verde en *staging*. **Cerrado** (PR #7, build #16; prueba manual en staging OK: registro, login, logout, /admin denegado, recuperación).

---

### ENTREGA 3 — Backend · *AppSync y DynamoDB responden correctamente*

- [ ] **TC-004 · Configurar Amplify Data y AppSync** — *Req: RT-02, RNF-01 · Diseño: §6, §7, §8, §9, §10.1*
  - [ ] 004.1 **GATE AT-2 (bloqueante):** redactar `docs/data-model.md` a partir de design §6–§7 (modelos, enums, patrones de acceso AP-01…AP-16, índices). **Revisión y aprobación antes de escribir modelos** (RT-02.3).
  - [ ] 004.2 Definir `a.schema` con modos de autorización: *User Pool* (por defecto) e *identity pool* (invitado, solo para lecturas públicas).
  - [ ] 004.3 Deshabilitar operaciones de escritura y suscripciones autogeneradas en modelos de negocio (ADR-004).
  - [ ] 004.4 Declarar tipos públicos y operaciones personalizadas (con *handlers* vacíos) según design §9.1.
  - [ ] 004.5 **Librería `_shared`** para Lambdas: esqueleto de *handler* (§10.1), `AppError` y errores tipados (§9.2), `assertActiveUser`, logger estructurado, utilidades de DynamoDB (transacciones con `ClientRequestToken`, claves canónicas).
  - [ ] 004.6 Operación de humo `ping` (AppSync → Lambda → DynamoDB) para validar la cadena completa.
  - **Verificación:** `ping` responde en *sandbox* y *staging*; un cliente sin sesión no puede invocar operaciones privadas.

- [ ] **TC-005 · Crear modelos DynamoDB** — *Req: RT-02, RNF-04 · Diseño: §6, §7*
  - [ ] 005.1 Modelos de negocio (13): Users, BusinessProfiles, Categories, Skills, Offers, Needs, ExchangeProposals, ProposalRevisions, ExchangeAgreements, ExchangeConfirmations, Reviews, Reports, Notifications — con atributos del documento y los añadidos (`version`, `categoryId`, `gsi*`, `participantIds`, contadores…).
  - [ ] 005.2 Modelos técnicos: `UniquenessLock`, `AdminAuditLog`, `MetricSnapshot`.
  - [ ] 005.3 **Índices secundarios** de design §7.1 (propietario, categoría+estado, propuestas recibidas/enviadas, acuerdos por participante+estado, notificaciones por destinatario+fecha, reportes por estado…).
  - [ ] 005.4 Confirmar en *sandbox* el soporte de reglas *owner* con lista de propietarios (`participantIds`); si no, aplicar el *fallback*: lecturas de propuestas/acuerdos mediante Lambda.
  - [ ] 005.5 Leer los **nombres reales de tablas e índices** desde CDK y entregarlos a las Lambdas por variables de entorno (sin escribirlos a mano).
  - [ ] 005.6 Activar PITR en *staging*/producción (decisión registrada).
  - **Verificación:** todos los índices existen; cada patrón AP-xx tiene una consulta de prueba que **no** usa `Scan`.

- [ ] **TC-006 · Configurar permisos IAM** — *Req: RNF-03, RT-03 · Diseño: §10*
  - [ ] 006.1 En `backend.ts`, conceder a cada Lambda **solo** las tablas, índices y acciones de la tabla de design §10 (sin `*`).
  - [ ] 006.2 Resolver dependencias circulares *function ↔ data* (`resourceGroupName: 'data'`) y documentar.
  - [ ] 006.3 Revisión de políticas sintetizadas contra el diseño; registrar en `docs/security.md`.
  - [ ] 006.4 **Harness de pruebas de autorización:** usuarios de prueba A, B y ADMIN en *sandbox*, con utilidades para invocar AppSync como cada uno y como invitado.
  - [ ] 006.5 Pruebas negativas de IAM (p. ej., la Lambda `matching` **no** puede escribir en Offers).
  - **Verificación:** CA-19 (parte inicial); el *harness* ejecuta la matriz de design §8.3 disponible hasta ahora.

- [ ] **TC-039 · Gestión de archivos en S3 *(nueva)*** — *Req: REQ-21 · Diseño: §15.3*
  - [ ] 039.1 `amplify/storage/resource.ts` con rutas `avatars/{entity_id}/*`, `logos/{entity_id}/*`, `private/{entity_id}/*`; bucket privado, sin acceso público.
  - [ ] 039.2 Componente de carga con validación de tipo (JPEG/PNG/WebP) y tamaño (OP-13) y URLs temporales para mostrar imágenes.
  - [ ] 039.3 Pruebas: un usuario **no** puede escribir en el prefijo de otro; archivo inválido rechazado; el bucket no es accesible públicamente.
  - **Verificación:** CA-02 (parte fotografía).

- [ ] **TC-011 · Perfil personal** — *Req: REQ-02 · Diseño: §6.3, §8, §10 (`catalog`), §15.2*
  - [ ] 011.1 Lambda `catalog`: `createMyProfile` (**`id = sub`** y correo tomados del token) y `updateMyProfile` (solo campos editables; estado y contadores protegidos).
  - [ ] 011.2 `getMyProfile` (AppSync, *owner*) y `getPublicProfile` / `listPublicProfiles` (proyección pública).
  - [ ] 011.3 UI: `/onboarding` y `/mi-perfil` (React Hook Form + Zod, foto con TC-039); cálculo de `profileCompleted`.
  - [ ] 011.4 Perfil público `/perfiles/[id]` (sin correo, teléfono ni apellido).
  - [ ] 011.5 Pruebas: **CS-07** (perfil público sin datos privados), no editar perfil ajeno, `id` forzado a `sub`, usuario suspendido bloqueado.
  - **Verificación:** CA-02.

> **GATE G3 ✔** — AppSync y DynamoDB operativos · **`docs/data-model.md` aprobado** · IAM por función revisado · perfil personal completo · *harness* de autorización funcionando.

---

### ENTREGA 4 — Marketplace · *Ofertas y necesidades funcionales*

- [ ] **TC-012 · Perfil comercial** — *Req: REQ-03*
  - [ ] 012.1 `createBusinessProfile`, `updateBusinessProfile` (`catalog`), `listMyBusinessProfiles`, `getPublicBusinessProfile`; propietario único.
  - [ ] 012.2 UI `/mi-perfil/negocios` y `/negocios/[id]`; logo con TC-039.
  - [ ] 012.3 Pruebas: solo el propietario edita; el negocio público no expone contacto.
  - **Verificación:** CA-03.

- [ ] **TC-014 · Categorías** — *Req: REQ-04.1, 04.3–04.5*
  - [ ] 014.1 `scripts/seed-catalog.ts` **idempotente** con las 6 categorías iniciales; ejecutar en cada ambiente.
  - [ ] 014.2 `listCategories` (invitado y autenticado) y página `/categorias`, `/categorias/[slug]`.
  - **Verificación:** las 6 categorías existen en *sandbox* y *staging*; repetir el seed no duplica.

- [ ] **TC-015 · Habilidades** — *Req: REQ-04.2*
  - [ ] 015.1 Seed de habilidades iniciales por categoría (propuesta a validar con negocio; p. ej. Identidad visual, Diseño gráfico, Inglés, Soporte TI, Gasfitería…).
  - [ ] 015.2 `listSkills` por categoría (índice `byCategory`).
  - **Verificación:** selector de habilidad dependiente de categoría en los formularios.

- [ ] **TC-016 · Ofertas** — *Req: REQ-05 · Diseño: §11.1*
  - [ ] 016.1 Esquemas Zod de oferta (compartidos) y normalización de `searchText`.
  - [ ] 016.2 Handlers `createOffer`, `updateOffer`, `pauseOffer`, `closeOffer` con máquina de estados (`version` + `gsiStatusCreated`), propietario y negocio propio.
  - [ ] 016.3 UI `/mis-ofertas`, `/mis-ofertas/nueva`, `/mis-ofertas/[id]/editar`; `listMyOffers` (índice `byOwner`).
  - [ ] 016.4 Lectura pública `listOffers`/`getOffer` y `/explorar/ofertas/[id]` (solo `ACTIVE`, proyección pública).
  - [ ] 016.5 Pruebas: **CS-01**; transiciones inválidas rechazadas; `MODERATED` no reactivable por el dueño; borradores no visibles públicamente.
  - **Verificación:** CA-04.

- [ ] **TC-017 · Necesidades** — *Req: REQ-06*
  - [ ] 017.1 Igual que TC-016 con `expectedHours` y `deadline` (≥ hoy).
  - [ ] 017.2 UI `/mis-necesidades` y `/explorar/necesidades/[id]`; `listNeeds`/`getNeed` públicos.
  - [ ] 017.3 Confirmar OP-01 (estados de Needs) antes de cerrar.
  - **Verificación:** CA-05.

- [ ] **TC-018 · Búsqueda** — *Req: REQ-07.1, 07.3–07.6 · Diseño: §7.2 (AP-03…AP-06)*
  - [ ] 018.1 `listOffers`/`listNeeds` con consultas acotadas por categoría y *fan-out* por categorías cuando no hay filtro (cursor por categoría).
  - [ ] 018.2 Paginación (20 por página, máx. 50) y estados vacío/carga/error.
  - [ ] 018.3 Página `/explorar` accesible **sin sesión** (cliente de servidor en modo invitado).
  - [ ] 018.4 Prueba de que ninguna ruta de usuario ejecuta `Scan`.
  - **Verificación:** CA-06 (búsqueda por categorías).

- [ ] **TC-019 · Filtros** — *Req: REQ-07.2*
  - [ ] 019.1 Filtros: palabra clave (`contains(searchText)` sobre páginas acotadas), categoría, ciudad, comuna, modalidad, tipo (oferta/necesidad).
  - [ ] 019.2 Filtro por ciudad usa `byCityStatus`; comuna y modalidad como filtro adicional.
  - [ ] 019.3 Pruebas con datos de ejemplo: combinación de filtros, resultados vacíos, ausencia de datos privados (**CS-07**).
  - **Verificación:** CA-06 completo.

- [ ] **TC-037 · Landing page y navegación pública *(nueva)*** — *Req: REQ-20*
  - [ ] 037.1 Landing: propuesta de valor, cómo funciona, categorías, ofertas y necesidades destacadas (`ACTIVE`), registro e inicio de sesión.
  - [ ] 037.2 Navegación pública: Inicio · Explorar · Categorías · Cómo funciona · Iniciar sesión · Registrarme; responsive *mobile-first*.
  - [ ] 037.3 Revisión de accesibilidad básica (contraste, teclado, etiquetas).
  - **Verificación:** vistas en móvil y escritorio; destacadas solo `ACTIVE`.

> **GATE G4 ✔** — Publicar, explorar y filtrar funciona de punta a punta · CS-01 y CS-07 en verde · seeds idempotentes en todos los ambientes.

---

### ENTREGA 5 — Coincidencias · *Matching entre usuarios*

- [ ] **TC-020 · MatchingService** — *Req: REQ-08 · Diseño: §14*
  - [ ] 020.1 Funciones **puras** de puntuación y reciprocidad (`matching/scoring.ts`) con pruebas unitarias y *fixtures*.
  - [ ] 020.2 Lambda `matching`: candidatos por `byCategoryStatus` (AP-15), exclusiones (propio, inactivas, suspendidos, modalidad incompatible), dirección recíproca/unidireccional, orden determinístico y tope de candidatos.
  - [ ] 020.3 `getMyMatches` y `getMatchDetails` con **motivos** (`reasons[]`) y paginación.
  - [ ] 020.4 UI `/coincidencias`: lista con etiqueta "Recíproca", motivos legibles y botón "Proponer intercambio" (precarga de datos).
  - [ ] 020.5 Pruebas: caso del documento (A ofrece diseño y necesita inglés; B ofrece inglés y necesita diseño → coincidencia recíproca primera); sin autocoincidencias; publicaciones pausadas/moderadas/suspendidos excluidos; **determinismo** (mismo resultado en ejecuciones repetidas); IAM de solo lectura verificado.
  - **Verificación:** CA-07.

> **GATE G5 ✔** — Coincidencias recíprocas demostradas con dos usuarios reales de prueba en *staging*.

---

### ENTREGA 6 — Intercambios · *Propuestas, acuerdos y confirmaciones*

- [ ] **TC-021 · Propuestas** — *Req: REQ-09 · Diseño: §12.1, §11.2*
  - [ ] 021.1 Esquema Zod `ProposalTerms` y tipos; función de **clave canónica** (participantes y publicaciones ordenados) con pruebas.
  - [ ] 021.2 Lambda `proposals`: `createProposal` (validaciones REQ-09.2–09.5, `UniquenessLock`, revisión v1, notificación) en **una transacción**; `rejectProposal`, `cancelProposal`.
  - [ ] 021.3 Lecturas `listSentProposals`, `listReceivedProposals`, `getProposal` (índices `bySender`/`byReceiverStatus`, acceso solo a participantes).
  - [ ] 021.4 UI `/propuestas` (enviadas/recibidas) y formulario de creación (incluye precarga desde coincidencias).
  - [ ] 021.5 Pruebas: auto-propuesta rechazada; publicación inactiva rechazada; usuario suspendido bloqueado; **dos solicitudes simultáneas idénticas → una `CONFLICT`**; propuesta cruzada A→B / B→A equivalente bloqueada; **CS-02 (parte creación)**.
  - **Verificación:** CA-08.

- [ ] **TC-022 · Revisiones (negociación)** — *Req: REQ-10 · Diseño: §12.2*
  - [ ] 022.1 `requestProposalChanges`: nueva revisión (versión + 1), propuesta a `NEGOTIATING`, revisiones previas inmutables y sin efecto.
  - [ ] 022.2 Aceptación por revisión (`acceptedBySender` / `acceptedByReceiver`); el autor acepta implícitamente su revisión.
  - [ ] 022.3 Conflicto de versión: aceptar una revisión obsoleta → `CONFLICT`.
  - [ ] 022.4 UI: línea de tiempo de revisiones con diferencias y acciones (aceptar, solicitar cambios, rechazar).
  - [ ] 022.5 Pruebas: solo participantes; cada uno acepta solo lo suyo; **CS-02 completo**.
  - **Verificación:** CA-09.

- [ ] **TC-023 · Acuerdos** — *Req: REQ-11 · Diseño: §12.2*
  - [ ] 023.1 `acceptProposal`: transacción única (revisión + propuesta `ACCEPTED` + acuerdo `agr_<proposalId>` con *snapshot* y `termsHash` + liberar `UniquenessLock` + notificaciones).
  - [ ] 023.2 Garantizar que ninguna operación modifique `termsSnapshot`.
  - [ ] 023.3 Lecturas `listMyAgreements` (índices `byParticipantA/B`, combinados) y `getAgreement`.
  - [ ] 023.4 UI `/intercambios` y `/intercambios/[id]` (términos aprobados en solo lectura).
  - [ ] 023.5 Pruebas: **doble aceptación simultánea → un solo acuerdo**; **CS-03**; intento de editar *snapshot* rechazado; el *hash* coincide con el contenido.
  - **Verificación:** CA-10 y CA-11.

- [ ] **TC-024 · Confirmaciones** — *Req: REQ-12 · Diseño: §12.3*
  - [ ] 024.1 `startAgreement` (`ACCEPTED → IN_PROGRESS`, `startedAt`).
  - [ ] 024.2 `confirmCommitment`: confirmación con id determinista; finalización atómica cuando ambas confirmaron; contadores `completedExchanges`; notificaciones.
  - [ ] 024.3 UI de seguimiento con estado de cada confirmación.
  - [ ] 024.4 Pruebas: **CS-06** (una sola confirmación no completa); **CS-10** (confirmaciones simultáneas → una finalización); confirmación repetida idempotente; nadie confirma por otro.
  - **Verificación:** CA-12 y CA-13.

- [ ] **TC-025 · Cancelaciones** — *Req: REQ-13.1–13.3 · Diseño: §12.5*
  - [ ] 025.1 `requestCancellation`: inmediata en `ACCEPTED`; en `IN_PROGRESS` requiere a la contraparte (OP-05).
  - [ ] 025.2 Bloqueo de cancelación en `COMPLETED`/`CANCELLED`; registro de motivo y fecha; notificaciones.
  - [ ] 025.3 Pruebas de cada transición permitida y prohibida.
  - **Verificación:** estados correctos y trazables en la UI.

- [ ] **TC-026 · Reportes** — *Req: REQ-13.4–13.5, REQ-15 · Diseño: §12.5*
  - [ ] 026.1 `reportAgreementIssue`: reporte + acuerdo `DISPUTED` en una transacción (OP-06); bloqueo de completar/cancelar unilateralmente.
  - [ ] 026.2 `createReport` (usuario o publicación) en Lambda `moderation`; sin autorreportes; reportante no revelado.
  - [ ] 026.3 UI para reportar desde perfiles, publicaciones y acuerdos.
  - [ ] 026.4 Pruebas: reportes visibles solo para `ADMIN`; transiciones de `DISPUTED`.
  - **Verificación:** CA-15 (parte creación; la resolución llega en TC-029).

- [ ] **TC-040 · Contacto entre participantes *(nueva)*** — *Req: REQ-17 · Diseño: §15.2, ADR-009*
  - [ ] 040.1 `shareContact(agreementId)` (consentimiento por participante, revocable) y `getCounterpartContact`.
  - [ ] 040.2 UI en el detalle del acuerdo: autorizar, ver contacto de la contraparte (si autorizó), revocar.
  - [ ] 040.3 Pruebas: sin acuerdo no hay contacto; sin consentimiento no se revela; solo la contraparte; **CS-07** intacto.
  - **Verificación:** REQ-17 demostrado de punta a punta.

> **GATE G6 ✔** — Flujo completo propuesta → negociación → acuerdo → confirmación bilateral en *staging* · CS-02, CS-03, CS-06 y CS-10 en verde.

---

### ENTREGA 7 — Confianza · *Reputación y moderación*

- [ ] **TC-027 · Valoraciones** — *Req: REQ-14 · Diseño: §12.4, ADR-010*
  - [ ] 027.1 `createReview`: `ConditionCheck` del acuerdo `COMPLETED` + `Put` con id determinista + contadores del valorado, en una transacción.
  - [ ] 027.2 Lecturas públicas `getUserReviews` y `getUserRatingSummary` (proyección pública).
  - [ ] 027.3 UI: formulario de valoración (puntuación, comentario, cumplimiento, comunicación) y resumen en perfil.
  - [ ] 027.4 Pruebas: **CS-05**; autovaloración rechazada; **doble valoración simultánea → una**; valoración no editable.
  - **Verificación:** CA-14.

- [ ] **TC-028 · Notificaciones** — *Req: REQ-16 · Diseño: §13, ADR-008*
  - [ ] 028.1 Lambda `notifications`: consumidor del *stream* de Notifications, envío SES, actualización condicional `PENDING → SENT`, DLQ y reintentos.
  - [ ] 028.2 Plantillas de correo en español sin datos privados innecesarios.
  - [ ] 028.3 `listMyNotifications` y `markNotificationRead`; UI `/notificaciones` con contador de no leídas.
  - [ ] 028.4 Tarea programada (EventBridge) para reintentar correos `FAILED`.
  - [ ] 028.5 Pruebas: **reentrega del *stream* → un solo correo**; fallo de SES **no** revierte la operación; permisos SES limitados a la identidad verificada.
  - **Verificación:** notificaciones en la app y por correo para los eventos clave.

- [ ] **TC-029 · Moderación** — *Req: REQ-18.2–18.6, REQ-15.5 · Diseño: §10 (`moderation`), §12.5*
  - [ ] 029.1 `moderatePublication`, `suspendUser` (estado + `AdminDisableUser` + `AdminUserGlobalSignOut` + ocultar publicaciones), `listReportsForAdmin`, `resolveReport` (OP-07).
  - [ ] 029.2 **Auditoría:** cada acción registra en `AdminAuditLog` (quién, qué, sobre qué, motivo, cuándo).
  - [ ] 029.3 Un admin no puede suspender a otro admin ni a sí mismo; notificación al afectado.
  - [ ] 029.4 Pruebas: **token vigente de usuario suspendido rechazado** (`assertActiveUser`); no-admin recibe `FORBIDDEN` en toda operación; publicación `MODERATED` desaparece de búsquedas y coincidencias.
  - **Verificación:** CA-16.

- [ ] **TC-030 · Administración** — *Req: REQ-18.1, 18.2, 18.7 · Diseño: §16.1 (`admin`)*
  - [ ] 030.1 UI `/admin` (usuarios, publicaciones, categorías, reportes, intercambios, estadísticas) con `requireAdmin()`.
  - [ ] 030.2 `listUsersForAdmin`, `listPublicationsForAdmin`, `listAgreementsForAdmin`, `manageCategories` (OP: incluye habilidades).
  - [ ] 030.3 `getAdminMetrics` + tarea programada diaria `MetricSnapshot`; **intercambios completados por mes** como métrica principal.
  - [ ] 030.4 Tarea programada de cierre de necesidades vencidas (OP-14).
  - [ ] 030.5 Pruebas: **CS-04 completo** (un usuario no puede asignarse `ADMIN` por ninguna vía); acceso denegado a `USER` en UI y API.
  - **Verificación:** administración funcional con métricas visibles.

- [ ] **TC-038 · Dashboard y navegación privada *(nueva)*** — *Req: REQ-19*
  - [ ] 038.1 Navegación privada: Dashboard · Explorar · Mis ofertas · Mis necesidades · Coincidencias · Propuestas · Intercambios · Notificaciones · Mi perfil.
  - [ ] 038.2 `/dashboard`: ofertas y necesidades activas, coincidencias, propuestas pendientes, intercambios en curso y completados, reputación.
  - [ ] 038.3 Vistas de seguimiento: enviadas, recibidas, negociaciones, acuerdos, completados, cancelaciones y reportes.
  - **Verificación:** cada contador coincide con los datos reales en *staging*.

> **GATE G7 ✔** — Reputación, notificaciones, moderación y administración operativas · CS-04 y CS-05 en verde · auditoría administrativa consultable.

---

### ENTREGA 8 — Producción · *Seguridad, pruebas y despliegue final*

- [ ] **TC-031 · Pruebas funcionales** — *Req: CA-01…CA-20*
  - [ ] 031.1 E2E (Playwright) del recorrido completo: registro → perfil → oferta/necesidad → coincidencia → propuesta → negociación → acuerdo → confirmación → valoración → reporte → moderación.
  - [ ] 031.2 Matriz de aceptación CA-01…CA-20 con evidencia por ítem.
  - **Verificación:** 20 de 20 criterios demostrados en *staging*.

- [ ] **TC-032 · Pruebas de autorización** — *Req: RNF-01, RNF-02, CS-01…CS-10*
  - [ ] 032.1 Ejecutar en CI el *harness* con CS-01…CS-10.
  - [ ] 032.2 Matriz completa de design §8.3 (invitado, `USER`, `ADMIN`) contra cada operación; ninguna lectura pública devuelve campos privados.
  - [ ] 032.3 Revisión final de IAM: sin `*`, cada función con su rol (CA-19).
  - **Verificación:** **cero** hallazgos de severidad alta.

- [ ] **TC-033 · Pruebas de concurrencia** — *Req: RNF-04, CS-10*
  - [ ] 033.1 Propuestas duplicadas simultáneas, doble aceptación, doble confirmación, doble valoración, cancelación vs. confirmación simultánea.
  - [ ] 033.2 Repetición N veces para detectar carreras intermitentes.
  - **Verificación:** siempre un único resultado válido; sin estados intermedios corruptos.

- [ ] **TC-034 · Pruebas responsive** — *Req: RNF-07*
  - [ ] 034.1 Vistas clave en móvil, tablet y escritorio; navegación por teclado; contraste AA; estados vacío/carga/error.
  - **Verificación:** sin desbordes ni bloqueos de uso en los tres anchos.

- [ ] **TC-041 · Observabilidad y alarmas *(nueva)*** — *Req: RNF-06 · Diseño: §19*
  - [ ] 041.1 Retención de logs, alarmas (errores/throttles de Lambda, 5xx y latencia de AppSync, throttling de DynamoDB, antigüedad del *stream*, rebotes de SES, DLQ).
  - [ ] 041.2 Verificar que los logs no contienen correos ni contenido de mensajes.
  - **Verificación:** una falla provocada en *staging* dispara su alarma.

- [ ] **TC-035 · Configurar dominio y producción** — *Req: RNF-05, RT-04 · Diseño: §18*
  - [ ] 035.1 Crear el ambiente de **producción** (rama `main`; idealmente cuenta separada) con backend y datos propios; ejecutar seeds.
  - [ ] 035.2 Dominio propio, HTTPS, redirecciones, variables públicas de producción.
  - [ ] 035.3 **SES:** verificar dominio (SPF/DKIM) y solicitar salida del *sandbox* (OP-16).
  - [ ] 035.4 **Decisión WAF** (limitación de tasa sobre AppSync y reglas administradas) y **MFA para administradores** (OP-12): registrar en ADR.
  - [ ] 035.5 Términos de uso y política de privacidad publicados; revisión legal (RNF-11).
  - [ ] 035.6 PITR activo, procedimiento de restauración documentado.
  - **Verificación:** CA-20.

- [ ] **TC-036 · Validar producción** — *Req: requisitos §7.3*
  - [ ] 036.1 Humo en producción: registro real, flujo corto de intercambio con cuentas de prueba, correo recibido, alarmas activas.
  - [ ] 036.2 Lista de verificación de entrega: módulos críticos · Cognito · AppSync · DynamoDB · Lambda · intercambios bilaterales · administración · IAM mínimo · Amplify · pruebas críticas · **sin severidad alta**.
  - [ ] 036.3 Retiro de datos de prueba; plan de piloto (objetivo ilustrativo: 100 usuarios, 60 perfiles completos, 30 propuestas, 10 intercambios).
  - **Verificación:** acta firmada de entrega para piloto.

> **GATE G8 ✔** — MVP listo para piloto.

---

## 3. Decisiones abiertas por tarea

| Decisión | Tarea que la resuelve | Antes de |
|---|---|---|
| OP-15 Región AWS · OP-17 Ramas | TC-001.2 | E1 |
| OP-18 Documentación Gen 2 | TC-002.6 | E1 |
| OP-11 Contraseñas · OP-16 SES | TC-003 | E2 |
| OP-01 Estados de Needs · OP-02 Modalidades · OP-09 Nombre/apellido · OP-13 Archivos | TC-004/005/039/011 | E3 |
| OP-08 Negocios por usuario | TC-012 | E4 |
| OP-03 Confirmación · OP-04 Inicio · OP-05 Cancelación · OP-06 Disputa | TC-022…TC-026 | E6 |
| OP-07 Resoluciones · OP-10 Comentarios públicos · OP-14 Cierre automático | TC-027, TC-029, TC-030 | E7 |
| OP-12 MFA | TC-035.4 | E8 |

---

## Anexo A — Guardarraíles (borrador para TC-001.9)

**`scripts/check-pins.mjs`** (AT-1)

```js
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const errors = [];

const m = /^15\.5\.(\d+)$/.exec(deps.next ?? '');
if (!m) errors.push(`next debe ser 15.5.x EXACTO (sin ^ ni ~). Actual: ${deps.next}`);
else if (Number(m[1]) < 15) errors.push(`next debe ser >= 15.5.15. Actual: ${deps.next}`);

const mustBeExact = [
  'aws-amplify', '@aws-amplify/adapter-nextjs', '@aws-amplify/backend',
  '@aws-amplify/backend-cli', 'aws-cdk-lib', 'constructs', 'typescript',
];
for (const name of mustBeExact) {
  if (deps[name] && !/^\d+\.\d+\.\d+$/.test(deps[name])) {
    errors.push(`${name} debe fijarse con versión exacta. Actual: ${deps[name]}`);
  }
}
if (deps.typescript && !/^5\./.test(deps.typescript)) {
  errors.push(`typescript debe permanecer en 5.x hasta validar compatibilidad. Actual: ${deps.typescript}`);
}

if (errors.length) { console.error('✖ check:pins\n' + errors.join('\n')); process.exit(1); }
console.log('✔ check:pins');
```

**`scripts/check-public-env.mjs`** (AT-3)

```js
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED = new Set([
  'NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_REGION', 'NEXT_PUBLIC_USER_POOL_ID',
  'NEXT_PUBLIC_USER_POOL_CLIENT_ID', 'NEXT_PUBLIC_APPSYNC_URL', 'NEXT_PUBLIC_S3_BUCKET_NAME',
]);
const SECRET_NAME = /(SECRET|PRIVATE|PASSWORD|TOKEN|ACCESS_?KEY|API_?KEY|CREDENTIAL)/i;
const AWS_KEY = /\b(AKIA|ASIA)[0-9A-Z]{16}\b|-----BEGIN (RSA |EC )?PRIVATE KEY-----/;
const SKIP = new Set(['node_modules', '.next', '.git', '.amplify', 'cdk.out']);
const errors = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry) || entry.startsWith('amplify_outputs')) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (!/\.(ts|tsx|js|mjs|json|ya?ml|env.*|md)$|^\.env/.test(entry)) continue;
    const text = readFileSync(path, 'utf8');
    if (AWS_KEY.test(text)) errors.push(`${path}: posible credencial AWS o clave privada`);
    for (const name of text.match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? []) {
      if (SECRET_NAME.test(name)) errors.push(`${path}: ${name} parece un secreto`);
      else if (!ALLOWED.has(name)) errors.push(`${path}: ${name} no está autorizada (agregar con ADR)`);
    }
  }
}
walk('.');

if (errors.length) { console.error('✖ check:env\n' + [...new Set(errors)].join('\n')); process.exit(1); }
console.log('✔ check:env');
```

> Son borradores: se ajustan en TC-001.9 y se prueban con casos negativos (ver verificación de TC-001).

## Anexo B — Comandos de arranque de la Entrega 1

```bash
# 0) Entorno
node -v                      # 22.x (LTS)
aws sts get-caller-identity  # perfil SSO activo, sin claves estáticas

# 1) Re-verificar versiones (los valores del diseño son de referencia: 2026-12-11)
npm view next versions --json | node -e "const v=JSON.parse(require('fs').readFileSync(0));console.log(v.filter(x=>/^15\.5\.\d+$/.test(x)).slice(-5))"
npm view @aws-amplify/adapter-nextjs version peerDependencies
npm view aws-amplify version
npm view @aws-amplify/backend version

# 2) Crear el proyecto con la versión EXACTA elegida (ej. 15.5.29)
npx create-next-app@15.5.29 talentocircular --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
cd talentocircular

# 3) Pins exactos
echo "save-exact=true" > .npmrc
sed -i -E 's/"(\^|~)([0-9])/"\2/' package.json && npm install

# 4) Stack del proyecto
npm install react-hook-form zod @hookform/resolvers lucide-react
npx shadcn@latest init

# 5) Backend Amplify Gen 2 (luego fijar versiones exactas) y sandbox
npm create amplify@latest
npx ampx sandbox

# 6) Guardarraíles
node scripts/check-pins.mjs && node scripts/check-public-env.mjs
```
