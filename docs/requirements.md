# TalentoCircular — requirements.md

> **Spec-Driven Development · Fase 1 de 3** (`requirements.md` → `design.md` → `tasks.md`)
> **Fuente:** `TALENTOCIRCULAR.docx` v2.0 (Especificación del MVP) · **Elaborado:** 2026-12-11 · **Estado:** Borrador para revisión
> **Mercado inicial:** Chile · **Modelo:** intercambio directo de servicios · **Público:** personas, emprendedores y pequeñas empresas

---

## 1. Introducción

### 1.1 Propósito

Definir **qué** debe hacer TalentoCircular en su MVP y **bajo qué restricciones técnicas**, de forma verificable. Este documento no describe cómo se construye (eso es `design.md`) ni en qué orden (eso es `tasks.md`).

Propuesta de valor: *Comparte lo que sabes. Recibe lo que necesitas.*

### 1.2 Alcance del MVP

El MVP debe permitir: registrar usuarios, crear perfiles personales y comerciales, publicar ofertas, registrar necesidades, buscar, detectar coincidencias, enviar y negociar propuestas, formalizar acuerdos, gestionar intercambios, confirmar cumplimiento bilateral, generar valoraciones y administrar usuarios y reportes.

### 1.3 Fuera del MVP

Créditos · pagos · comisiones · chat en tiempo real · videollamadas · IA · aplicación móvil nativa · suscripciones · marketplace de servicios pagados · comunidades institucionales · geolocalización precisa.

### 1.4 Principios

Intercambio directo entre dos participantes · sin moneda interna · sin créditos ni puntos · sin pagos obligatorios · acuerdos voluntarios · condiciones transparentes · confirmación bilateral · reputación basada en intercambios completados.

### 1.5 Roles

| Rol | Descripción | Mecanismo |
|---|---|---|
| **Visitante** | Explora publicaciones y perfiles públicos. Sin operaciones privadas. | Sin sesión (acceso invitado) |
| **Usuario registrado** | Administra su perfil, publica, propone, negocia, acuerda, confirma, valora y reporta. | Cognito, grupo `USER` |
| **Emprendedor** | Usuario registrado con perfil comercial asociado. Un negocio tiene un propietario responsable. | Cognito, grupo `USER` + `BusinessProfile` |
| **Administrador** | Gestiona usuarios, modera, administra categorías, consulta reportes y métricas. | Cognito, grupo `ADMIN` (controlado) |

### 1.6 Glosario

| Término | Significado |
|---|---|
| **Oferta** | Servicio o habilidad que un usuario ofrece. |
| **Necesidad** | Servicio o habilidad que un usuario busca. |
| **Coincidencia** | Relación detectada por reglas determinísticas entre ofertas y necesidades; es *recíproca* cuando A ofrece lo que B necesita y B ofrece lo que A necesita. |
| **Propuesta** | Oferta formal de intercambio de un emisor a un receptor. |
| **Revisión** | Versión inmutable de los términos de una propuesta. |
| **Acuerdo** | Compromiso formal creado al aceptar una propuesta, con *snapshot* inmutable de términos. |
| **Confirmación** | Declaración de un participante de que el intercambio se cumplió. |
| **Snapshot** | Copia inmutable de los términos aprobados. |
| **Handler** | Función Lambda que aplica reglas de negocio y transiciones de estado. |

### 1.7 Notación y convenciones

- **EARS** (Easy Approach to Requirements Syntax): `CUANDO <evento>, EL SISTEMA DEBERÁ <respuesta>` · `MIENTRAS <estado>, …` · `SI <condición no deseada>, ENTONCES …` · `EL SISTEMA DEBERÁ …` (siempre) · `EL SISTEMA NO DEBERÁ …` (prohibición).
- **Identificadores:** `RT-xx` restricción técnica · `REQ-xx.n` requisito funcional · `RNF-xx` no funcional · `RN-xx` regla de negocio · `CA-xx` criterio de aceptación · `CS-xx` prueba de seguridad · `OP-xx` decisión abierta.
- **Entrega (E1–E8):** etapa de implementación recomendada en el documento fuente (§4 del punto 2). Ver `tasks.md`.

| Entrega | Resultado verificable |
|---|---|
| E1 Fundación AWS | Next.js desplegado en Amplify |
| E2 Autenticación | Cognito registra e identifica usuarios |
| E3 Backend | AppSync y DynamoDB responden correctamente |
| E4 Marketplace | Ofertas y necesidades funcionales |
| E5 Coincidencias | Matching entre usuarios |
| E6 Intercambios | Propuestas, acuerdos y confirmaciones |
| E7 Confianza | Reputación y moderación |
| E8 Producción | Seguridad, pruebas y despliegue final |

---

## 2. Restricciones técnicas obligatorias (punto 2 — *Ajustes técnicos*)

Estas restricciones condicionan **todas** las tareas. Si una tarea las contradice, la tarea se corrige, no la restricción.

### RT-01 · Amplify y Next.js (versión fijada)

1. EL SISTEMA DEBERÁ usar **Next.js 15.5.x** con versión **exacta** en `package.json` (sin `^` ni `~`) y *lockfile* versionado.
2. EL SISTEMA DEBERÁ usar un parche **≥ 15.5.15**, valor mínimo que exige la documentación vigente del adaptador SSR de Amplify; al **2026-12-11** el último parche 15.5.x publicado en npm es **15.5.29** (valor de referencia; se **re-verifica** al crear el proyecto).
3. ANTES de iniciar el desarrollo funcional, EL SISTEMA DEBERÁ pasar una **validación de compatibilidad** (*spike*) que demuestre que funcionan juntos: Next.js fijado + `aws-amplify` v6 + `@aws-amplify/adapter-nextjs` + `@aws-amplify/backend` + Amplify Hosting (build, SSR, *middleware*, lectura de sesión en servidor, cliente Data en servidor).
4. EL SISTEMA NO DEBERÁ actualizarse a Next.js 16 ni a otra versión mayor/menor de Next.js sin un **ADR** aprobado y la repetición completa de la validación del punto 3.
5. DONDE un bot de dependencias esté activo, DEBERÁ configurarse para **no proponer** actualizaciones mayores/menores de `next`.

> **Nota de verificación (2026-12-11):** el adaptador `@aws-amplify/adapter-nextjs` 1.8.1 declara compatibilidad `next >=13.5.0 <17.0.0` y la documentación más reciente del adaptador recomienda Next.js 16.2+. El proyecto **mantiene 15.5.x por decisión de la especificación**; migrar a 16 queda como evaluación posterior al MVP (ver `design.md`, ADR-001).

### RT-02 · Modelo DynamoDB por entidad lógica

1. EL SISTEMA DEBERÁ usar **una tabla por entidad lógica** mediante Amplify Data. EL SISTEMA NO DEBERÁ usar diseño de tabla única en el MVP.
2. EL SISTEMA DEBERÁ resolver relaciones mediante **identificadores y consultas explícitas** (DynamoDB no tiene claves foráneas).
3. ANTES de implementar el catálogo (E4) y las coincidencias (E5), el equipo DEBERÁ haber **diseñado y aprobado** los patrones de acceso y los índices secundarios (documento `docs/data-model.md`).
4. EL SISTEMA NO DEBERÁ asumir que una consulta arbitraria por cualquier atributo es eficiente; EL SISTEMA NO DEBERÁ ejecutar `Scan` en solicitudes de usuario.
5. La búsqueda textual avanzada queda fuera del MVP; el MVP usa filtros y consultas acotadas por categoría, estado y ubicación.

### RT-03 · Variables, credenciales y permisos

1. El frontend (Next.js) DEBERÁ recibir **solo identificadores públicos** de recursos (`NEXT_PUBLIC_*`).
2. EL SISTEMA NO DEBERÁ incluir credenciales AWS privadas, claves ni secretos en Next.js, en el repositorio ni en variables `NEXT_PUBLIC_*`.
3. Toda **operación privilegiada** DEBERÁ ejecutarse en **AWS Lambda** con un rol IAM de permisos mínimos.
4. Los valores públicos **no sustituyen** los permisos IAM ni las reglas de autorización de AppSync.
5. EL SISTEMA DEBERÁ incluir una **verificación automática** (CI) que falle si una variable `NEXT_PUBLIC_*` tiene nombre de secreto o si aparece una credencial AWS en el código.

### RT-04 · Infraestructura como código

1. La infraestructura DEBERÁ definirse con Amplify (recursos en TypeScript) y mantenerse **versionada** en el repositorio.
2. EL SISTEMA NO DEBERÁ crear manualmente recursos ya administrados por Amplify sin documentar la razón (ADR o nota en `docs/deployment.md`).

### RT-05 · Orden de implementación

1. El desarrollo DEBERÁ comenzar por **E1 (Fundación AWS) y E2 (Autenticación)** y NO DEBERÁ iniciar la lógica de negocio hasta comprobar que Next.js, Amplify y Cognito funcionan juntos en un entorno desplegado.
2. NO DEBERÁN construirse las 13 entidades y todos los módulos a la vez.

### RT-06 · Stack definido

Frontend: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, Zod, Lucide Icons.
AWS: Amplify (hosting/backend administrado), Cognito, AppSync (GraphQL), DynamoDB, Lambda, S3, SES, CloudWatch, IAM, EventBridge y WAF (si se requiere en producción).
Cualquier librería o servicio fuera de esta lista DEBERÁ justificarse con un ADR.

---

## 3. Requisitos funcionales

### REQ-01 · Registro, autenticación y sesión — *E2*

**Como** visitante, **quiero** registrarme e iniciar sesión de forma segura **para** usar las funciones privadas.

1. CUANDO un visitante envíe un registro con correo y contraseña válidos, EL SISTEMA DEBERÁ crear el usuario en Cognito y enviar un código de verificación al correo.
2. CUANDO el usuario ingrese un código correcto, EL SISTEMA DEBERÁ confirmar la cuenta y asignarla al grupo `USER`.
3. SI el código es incorrecto o está vencido, ENTONCES EL SISTEMA DEBERÁ rechazar la confirmación con un mensaje claro y permitir reenviar el código.
4. SI un usuario con correo sin confirmar intenta iniciar sesión, ENTONCES EL SISTEMA DEBERÁ impedir el acceso y ofrecer completar la confirmación.
5. CUANDO un usuario confirmado ingrese credenciales válidas, EL SISTEMA DEBERÁ iniciar sesión y dejar la sesión disponible tanto para el cliente como para los componentes de servidor de Next.js.
6. CUANDO el usuario cierre sesión, EL SISTEMA DEBERÁ eliminar la sesión y llevarlo a una página pública.
7. CUANDO un usuario solicite recuperar su contraseña, EL SISTEMA DEBERÁ enviar un código al correo registrado y permitir definir una contraseña nueva que cumpla la política vigente, sin revelar si el correo existe.
8. MIENTRAS la sesión esté activa, EL SISTEMA DEBERÁ renovar los tokens automáticamente; SI la renovación falla, ENTONCES DEBERÁ llevar al usuario a iniciar sesión conservando un destino de retorno **interno y validado**.
9. SI un visitante accede a una ruta privada, ENTONCES EL SISTEMA DEBERÁ redirigirlo al inicio de sesión.
10. CUANDO un usuario confirmado inicie sesión por primera vez sin perfil, EL SISTEMA DEBERÁ dirigirlo a completar su perfil (*onboarding*).
11. EL SISTEMA NO DEBERÁ permitir que un usuario se asigne, modifique o eleve sus grupos o permisos desde el frontend. El grupo `ADMIN` solo se asigna mediante un procedimiento operativo controlado.

### REQ-02 · Perfil personal — *E3*

**Como** usuario registrado, **quiero** gestionar mi perfil **para** que otros me conozcan y confíen en mí.

1. CUANDO un usuario autenticado cree su perfil (`createMyProfile`), EL SISTEMA DEBERÁ derivar su identificador y su correo **del token de Cognito**, nunca de datos enviados por el navegador.
2. EL SISTEMA DEBERÁ permitir editar: nombre, apellido, nombre público, fotografía, descripción, ciudad, comuna, modalidad y portafolio opcional (URL `http/https`).
3. EL SISTEMA DEBERÁ exigir un nombre público y validar longitud y formato de todos los campos.
4. EL SISTEMA DEBERÁ mostrar en el **perfil público** únicamente: nombre público, fotografía, descripción, ciudad, comuna, modalidad, portafolio, ofertas y necesidades activas, y resumen de reputación.
5. EL SISTEMA NO DEBERÁ exponer correo, teléfono ni datos de contacto en ninguna consulta pública; nombre y apellido tampoco se muestran salvo que el usuario los use como nombre público.
6. Las habilidades y necesidades mostradas en el perfil DEBERÁN derivarse de sus ofertas y necesidades activas.
7. EL SISTEMA NO DEBERÁ permitir modificar el perfil de otro usuario ni los campos administrados por el sistema (estado, contadores de reputación).
8. SI el usuario está suspendido, ENTONCES EL SISTEMA DEBERÁ ocultar su perfil público y bloquear sus operaciones de escritura.

### REQ-03 · Perfil comercial — *E4*

**Como** emprendedor, **quiero** representar mi negocio **para** publicar servicios empresariales.

1. CUANDO un usuario registrado cree un perfil comercial, EL SISTEMA DEBERÁ asociarlo a él como **propietario responsable único**.
2. EL SISTEMA DEBERÁ permitir: nombre comercial, descripción, categoría, logo, sitio web (URL válida), ciudad y comuna.
3. EL SISTEMA DEBERÁ permitir editar el perfil comercial solo a su propietario.
4. CUANDO se publique una oferta o necesidad a nombre de un negocio, EL SISTEMA DEBERÁ validar que el negocio pertenece al usuario autenticado.
5. EL SISTEMA DEBERÁ mostrar el perfil comercial público sin datos de contacto privados.

### REQ-04 · Categorías y habilidades — *E3–E4*

1. EL SISTEMA DEBERÁ disponer en **cada ambiente** de las categorías iniciales: Diseño y creatividad · Tecnología y soporte TI · Educación e idiomas · Marketing y negocios · Oficios y reparaciones · Bienestar y desarrollo personal.
2. EL SISTEMA DEBERÁ modelar habilidades que pertenezcan a una categoría; cada oferta y necesidad DEBERÁ referenciar una habilidad.
3. EL SISTEMA DEBERÁ permitir usar solo categorías y habilidades **activas** en publicaciones nuevas.
4. CUANDO un administrador desactive una categoría, EL SISTEMA DEBERÁ conservar las publicaciones existentes y bloquear su uso en publicaciones nuevas.
5. EL SISTEMA DEBERÁ validar en backend que solo `ADMIN` gestione categorías.

### REQ-05 · Ofertas — *E4*

**Como** usuario, **quiero** publicar lo que ofrezco **para** recibir propuestas.

1. EL SISTEMA DEBERÁ permitir crear ofertas con: título, descripción, categoría, habilidad, modalidad, ubicación, horas estimadas, disponibilidad, requisitos y estado.
2. EL SISTEMA DEBERÁ gestionar los estados `DRAFT`, `ACTIVE`, `PAUSED`, `CLOSED` y `MODERATED`, aplicando solo transiciones válidas (ver `design.md`).
3. EL SISTEMA DEBERÁ permitir modificar una oferta únicamente a su propietario; la visibilidad pública DEBERÁ limitarse a ofertas `ACTIVE`.
4. EL SISTEMA DEBERÁ validar: horas estimadas > 0; ubicación obligatoria cuando la modalidad sea presencial o híbrida; habilidad activa.
5. SI una oferta está `MODERATED`, ENTONCES solo un administrador PODRÁ cambiar su estado.
6. CUANDO una oferta se pause o cierre, EL SISTEMA DEBERÁ excluirla de búsquedas y coincidencias y rechazar nuevas propuestas que la referencien, sin alterar propuestas ni acuerdos ya existentes.
7. EL SISTEMA DEBERÁ permitir asociar la oferta a un perfil comercial propio.

### REQ-06 · Necesidades — *E4*

1. EL SISTEMA DEBERÁ permitir registrar necesidades con: título, descripción, categoría, habilidad requerida, modalidad, ubicación, horas estimadas, fecha límite y estado.
2. Aplican, con los mismos criterios, REQ-05.2 a REQ-05.7 (estados, propietario, validaciones, exclusión al pausar/cerrar, vínculo con negocio).
3. CUANDO se cree o active una necesidad, EL SISTEMA DEBERÁ validar que la fecha límite no sea anterior a la fecha actual.

### REQ-07 · Exploración y búsqueda — *E4*

1. EL SISTEMA DEBERÁ permitir a visitantes y usuarios explorar ofertas y necesidades `ACTIVE` y perfiles públicos **sin iniciar sesión**.
2. EL SISTEMA DEBERÁ ofrecer filtros por: palabras clave, categoría, ciudad, comuna, modalidad y tipo de publicación (oferta/necesidad).
3. EL SISTEMA DEBERÁ paginar los resultados con un tamaño máximo por página.
4. EL SISTEMA DEBERÁ devolver únicamente datos públicos en las consultas públicas.
5. EL SISTEMA DEBERÁ resolver cada búsqueda con **consultas acotadas** por categoría, estado y/o ubicación (RT-02); NO DEBERÁ ejecutar `Scan` completo.
6. SI no hay resultados, ENTONCES EL SISTEMA DEBERÁ mostrar un estado vacío con sugerencias (quitar filtros, crear una necesidad).

### REQ-08 · Coincidencias — *E5*

**Como** usuario, **quiero** ver con quién puedo intercambiar **para** proponer rápido.

1. CUANDO un usuario consulte sus coincidencias (`getMyMatches`), EL SISTEMA DEBERÁ evaluar sus ofertas y necesidades activas contra las publicaciones activas de otros usuarios.
2. EL SISTEMA DEBERÁ **priorizar** las coincidencias **recíprocas** (A ofrece lo que B necesita y B ofrece lo que A necesita).
3. EL SISTEMA DEBERÁ también mostrar coincidencias unidireccionales para permitir propuestas flexibles.
4. EL SISTEMA DEBERÁ excluir: publicaciones del propio usuario, publicaciones no `ACTIVE`, y publicaciones de usuarios suspendidos.
5. EL SISTEMA DEBERÁ priorizar por categoría, modalidad y ubicación.
6. EL SISTEMA DEBERÁ entregar con cada coincidencia los **motivos** que la originan (`getMatchDetails`).
7. EL SISTEMA DEBERÁ usar **reglas determinísticas, sin IA**: iguales entradas producen el mismo orden.
8. CUANDO el usuario elija una coincidencia, EL SISTEMA DEBERÁ permitir crear una propuesta con los datos precargados.

### REQ-09 · Propuestas — *E6*

1. CUANDO un usuario cree una propuesta (`createProposal`), EL SISTEMA DEBERÁ registrar emisor (tomado del token) y receptor, estado `PENDING` y una revisión inicial (versión 1).
2. EL SISTEMA DEBERÁ solicitar: servicio que ofrece, servicio que solicita, descripción, alcance, entregables, horas estimadas, fecha, modalidad y condiciones; las publicaciones relacionadas son **opcionales**.
3. SI la propuesta no describe qué ofrece y qué solicita cada participante, ENTONCES EL SISTEMA DEBERÁ rechazarla con error de validación.
4. SI emisor y receptor son el mismo usuario, ENTONCES EL SISTEMA DEBERÁ rechazarla.
5. SI una publicación referenciada no está `ACTIVE` o no pertenece al participante indicado, ENTONCES EL SISTEMA DEBERÁ rechazarla.
6. SI ya existe una propuesta activa (`PENDING` o `NEGOTIATING`) equivalente entre los mismos participantes y publicaciones, ENTONCES EL SISTEMA DEBERÁ rechazarla por duplicada, **incluso ante solicitudes simultáneas**.
7. EL SISTEMA DEBERÁ permitir al receptor **aceptar**, **rechazar** o **solicitar cambios**, y al emisor **cancelar** mientras la propuesta no sea terminal.
8. EL SISTEMA NO DEBERÁ permitir que un participante acepte o rechace en nombre del otro, ni que el emisor acepte su propia propuesta.
9. SI el emisor o el receptor están suspendidos, ENTONCES EL SISTEMA DEBERÁ impedir crear o responder propuestas.
10. CUANDO cambie el estado de una propuesta, EL SISTEMA DEBERÁ notificar al otro participante.

### REQ-10 · Negociación y revisiones — *E6*

1. CUANDO un participante solicite cambios (`requestProposalChanges`), EL SISTEMA DEBERÁ crear una **revisión nueva** (versión + 1) con los términos propuestos y dejar la propuesta en `NEGOTIATING`.
2. Las revisiones anteriores DEBERÁN ser **inmutables** y consultables por ambos participantes.
3. Una revisión DEBERÁ convertirse en condiciones vigentes **solo cuando ambas partes la acepten**; el autor de una revisión la acepta implícitamente.
4. CUANDO se cree una revisión nueva, EL SISTEMA DEBERÁ dejar sin efecto las anteriores no aceptadas bilateralmente.
5. SI un participante intenta aceptar una revisión que ya no es la más reciente, ENTONCES EL SISTEMA DEBERÁ rechazar la operación por conflicto de versión e informar el cambio.
6. EL SISTEMA DEBERÁ permitir crear revisiones únicamente a los participantes de la propuesta.

### REQ-11 · Acuerdos — *E6*

1. CUANDO ambas partes hayan aceptado la revisión vigente, EL SISTEMA DEBERÁ, **en una única operación atómica**, marcar la propuesta `ACCEPTED` y crear el acuerdo (estado `ACCEPTED`) con participantes, fecha de aceptación y *snapshot* de los términos aprobados.
2. EL SISTEMA NO DEBERÁ permitir ninguna modificación directa del *snapshot*, ni siquiera a administradores.
3. EL SISTEMA DEBERÁ crear **un único acuerdo por propuesta aceptada**, aun ante reintentos o doble envío.
4. EL SISTEMA DEBERÁ permitir ver y gestionar un acuerdo solo a sus participantes (los administradores tienen lectura).
5. CUANDO se cree un acuerdo, EL SISTEMA DEBERÁ notificar a ambos participantes.

### REQ-12 · Ejecución, confirmación bilateral y finalización — *E6*

1. CUANDO un participante inicie un acuerdo `ACCEPTED` (`startAgreement`), EL SISTEMA DEBERÁ pasarlo a `IN_PROGRESS` y registrar `startedAt`.
2. CUANDO un participante confirme su compromiso (`confirmCommitment`) sobre un acuerdo `IN_PROGRESS`, EL SISTEMA DEBERÁ registrar **una** confirmación por participante (idempotente).
3. MIENTRAS solo una parte haya confirmado, EL SISTEMA DEBERÁ mantener el acuerdo en `IN_PROGRESS`.
4. CUANDO ambas partes hayan confirmado, EL SISTEMA DEBERÁ pasar el acuerdo a `COMPLETED` y registrar `completedAt`, **atómicamente** con el registro de la confirmación.
5. ANTE confirmaciones simultáneas de ambas partes, EL SISTEMA DEBERÁ completar el acuerdo **exactamente una vez**.
6. EL SISTEMA NO DEBERÁ permitir que un participante confirme por el otro.
7. CUANDO un acuerdo se complete, EL SISTEMA DEBERÁ actualizar el contador de intercambios completados de ambos participantes y notificarlos.

### REQ-13 · Cancelaciones y disputas — *E6*

1. CUANDO un participante solicite cancelar un acuerdo `ACCEPTED` (no iniciado), EL SISTEMA DEBERÁ cancelarlo (`CANCELLED`) registrando motivo y fecha.
2. CUANDO un participante solicite cancelar un acuerdo `IN_PROGRESS`, EL SISTEMA DEBERÁ registrar la solicitud y notificar a la contraparte; el acuerdo pasará a `CANCELLED` cuando la contraparte lo confirme.
3. EL SISTEMA NO DEBERÁ permitir cancelar acuerdos `COMPLETED` o `CANCELLED`.
4. CUANDO un participante reporte un problema sobre un acuerdo `IN_PROGRESS` (`reportAgreementIssue`), EL SISTEMA DEBERÁ crear un reporte y pasar el acuerdo a `DISPUTED`.
5. MIENTRAS un acuerdo esté `DISPUTED`, EL SISTEMA NO DEBERÁ permitir completarlo ni cancelarlo unilateralmente; solo una resolución administrativa PODRÁ cambiar su estado.

### REQ-14 · Valoraciones y reputación — *E7*

1. CUANDO un acuerdo esté `COMPLETED`, EL SISTEMA DEBERÁ permitir a cada participante valorar a su contraparte con: puntuación general (1–5), comentario, evaluación de cumplimiento (1–5) y evaluación de comunicación (1–5).
2. SI el acuerdo no está `COMPLETED` o quien valora no es participante, ENTONCES EL SISTEMA DEBERÁ rechazar la valoración.
3. EL SISTEMA DEBERÁ permitir **una sola valoración por participante por acuerdo**, incluso ante solicitudes simultáneas.
4. EL SISTEMA NO DEBERÁ permitir autovaloraciones.
5. EL SISTEMA DEBERÁ mostrar en el perfil público el promedio, la cantidad de valoraciones y las más recientes.
6. La reputación DEBERÁ basarse **solo** en intercambios completados.
7. En el MVP las valoraciones no son editables.

### REQ-15 · Reportes — *E6–E7*

1. EL SISTEMA DEBERÁ permitir a un usuario reportar a otro usuario, una publicación o un problema de acuerdo, indicando motivo y descripción.
2. EL SISTEMA DEBERÁ gestionar el estado del reporte: `OPEN` → `IN_REVIEW` → `RESOLVED` | `DISMISSED`.
3. EL SISTEMA NO DEBERÁ permitir reportes sobre uno mismo.
4. EL SISTEMA NO DEBERÁ revelar la identidad del reportante al usuario reportado.
5. CUANDO se resuelva un reporte, EL SISTEMA DEBERÁ registrar resolución, responsable y fecha, y notificar al reportante.

### REQ-16 · Notificaciones — *E7*

1. EL SISTEMA DEBERÁ generar notificaciones dentro de la aplicación para: propuesta recibida, cambios solicitados, propuesta aceptada/rechazada/cancelada, acuerdo creado/iniciado, confirmación de la contraparte, acuerdo completado, cancelación solicitada o confirmada, disputa, valoración recibida, publicación moderada, cuenta suspendida y reporte resuelto.
2. EL SISTEMA DEBERÁ enviar correo transaccional (SES) para los eventos clave.
3. EL SISTEMA DEBERÁ procesar las notificaciones de forma **desacoplada e idempotente**: un reintento NO DEBERÁ duplicar notificaciones ni correos.
4. SI falla el envío de un correo, ENTONCES EL SISTEMA NO DEBERÁ revertir la operación de negocio que lo originó.
5. EL SISTEMA DEBERÁ permitir al usuario listar sus notificaciones y marcarlas como leídas.
6. Los correos NO DEBERÁN incluir datos privados innecesarios.

### REQ-17 · Contacto entre participantes — *E6*

1. ANTES de aceptar una propuesta, EL SISTEMA DEBERÁ limitar la comunicación al contenido de la propuesta y sus revisiones; NO DEBERÁ mostrar datos de contacto directo.
2. DESPUÉS de crearse el acuerdo, EL SISTEMA DEBERÁ permitir que cada participante **autorice** compartir sus datos de contacto con su contraparte.
3. EL SISTEMA DEBERÁ revelar los datos de contacto **solo** a la contraparte del acuerdo y **solo** tras su autorización explícita.
4. EL SISTEMA DEBERÁ permitir revocar la autorización para consultas futuras.
5. El chat en tiempo real queda fuera del MVP.

### REQ-18 · Administración y moderación — *E7*

1. EL SISTEMA DEBERÁ validar el grupo `ADMIN` **en el backend** en cada operación administrativa, aunque la interfaz oculte las opciones.
2. EL SISTEMA DEBERÁ permitir al administrador: listar usuarios (`listUsersForAdmin`), suspender cuentas (`suspendUser`), moderar publicaciones (`moderatePublication`), gestionar categorías (`manageCategories`), listar y resolver reportes (`listReportsForAdmin`, `resolveReport`), consultar intercambios y publicaciones, y ver métricas.
3. CUANDO se suspenda un usuario, EL SISTEMA DEBERÁ marcarlo `SUSPENDED`, impedir nuevos inicios de sesión, cerrar sus sesiones activas y ocultar sus publicaciones.
4. CUANDO se modere una publicación, EL SISTEMA DEBERÁ pasarla a `MODERATED` y notificar al propietario.
5. EL SISTEMA DEBERÁ **registrar toda acción administrativa** (quién, cuándo, qué, sobre qué recurso y motivo).
6. EL SISTEMA NO DEBERÁ permitir que un administrador suspenda a otro administrador ni a sí mismo.
7. EL SISTEMA DEBERÁ mostrar métricas: usuarios registrados, perfiles completos, ofertas y necesidades activas, coincidencias, propuestas enviadas y aceptadas, acuerdos completados, usuarios recurrentes, valoración promedio e **intercambios completados por mes** (métrica principal).

### REQ-19 · Seguimiento y dashboard — *E6–E7*

1. EL SISTEMA DEBERÁ permitir a cada participante ver: propuestas enviadas, propuestas recibidas, negociaciones, acuerdos aceptados, intercambios en curso, intercambios completados, cancelaciones y reportes.
2. EL SISTEMA DEBERÁ mostrar en el *dashboard*: ofertas activas, necesidades activas, coincidencias, propuestas pendientes, intercambios en curso, intercambios completados y reputación.
3. EL SISTEMA DEBERÁ ofrecer navegación privada: Dashboard · Explorar · Mis ofertas · Mis necesidades · Coincidencias · Propuestas · Intercambios · Notificaciones · Mi perfil.

### REQ-20 · Landing page y navegación pública — *E4*

1. EL SISTEMA DEBERÁ presentar: propuesta de valor, cómo funciona, categorías, ofertas destacadas, necesidades destacadas, registro e inicio de sesión.
2. EL SISTEMA DEBERÁ mostrar como destacadas **solo** publicaciones `ACTIVE`.
3. EL SISTEMA DEBERÁ ofrecer navegación pública: Inicio · Explorar · Categorías · Cómo funciona · Iniciar sesión · Registrarme.

### REQ-21 · Archivos (fotografías y logos) — *E3*

1. EL SISTEMA DEBERÁ almacenar archivos en S3 con **almacenamiento privado**.
2. EL SISTEMA DEBERÁ servir fotografías públicas mediante una **ruta controlada** (URL temporal o ruta mediada), no mediante acceso público al bucket.
3. EL SISTEMA DEBERÁ exigir autorización y enlaces temporales para documentos privados.
4. EL SISTEMA DEBERÁ permitir escribir solo en el prefijo propio del usuario.
5. SI el archivo no cumple tipo (JPEG, PNG, WebP) o tamaño máximo, ENTONCES EL SISTEMA DEBERÁ rechazarlo con un mensaje claro.

---

## 4. Requisitos no funcionales

| ID | Requisito |
|---|---|
| **RNF-01 Autenticación y autorización** | AppSync DEBERÁ aplicar autorización por propietario, usuario autenticado y grupo administrativo. Cada handler DEBERÁ revalidar identidad y propiedad usando la identidad **verificada del token** (`sub`), nunca un ID del payload. El *middleware* de Next.js NO DEBERÁ ser la única barrera: las rutas y datos privados DEBERÁN verificarse también en componentes/handlers de servidor y en el backend. Los handlers DEBERÁN rechazar operaciones de usuarios suspendidos aunque su token siga vigente. |
| **RNF-02 Protección de datos** | No exponer correos, teléfonos ni tokens privados · no permitir modificación de acuerdos por terceros · no permitir autoasignación de roles · **validar todas las entradas** (cliente y servidor, con los mismos esquemas Zod) · registrar acciones administrativas · cifrado en tránsito (HTTPS) y en reposo (DynamoDB y S3) · los registros (*logs*) NO DEBERÁN contener datos personales sensibles. |
| **RNF-03 Permisos IAM mínimos** | Cada Lambda DEBERÁ tener su propio rol con acceso solo a las tablas, índices y acciones que necesita. NO conceder acceso global a todas las tablas ni `*` en recursos o acciones. |
| **RNF-04 Integridad y concurrencia** | Las operaciones críticas DEBERÁN usar **transacciones de DynamoDB**, condiciones de escritura y **control de versión**. DEBERÁN ser idempotentes ante reintentos. Las notificaciones se procesan de forma desacoplada e idempotente. |
| **RNF-05 Infraestructura y ambientes** | Tres ambientes (desarrollo/*sandbox* individual, *staging*, producción), cada uno con **recursos y datos propios**. Infraestructura versionada (RT-04). |
| **RNF-06 Observabilidad** | Logs estructurados en CloudWatch con identificador de correlación; alarmas básicas de errores, *throttling* y latencia; revisión de logs de Amplify Hosting. |
| **RNF-07 Experiencia de usuario** | Responsive, *mobile-first*, accesible (objetivo WCAG 2.2 AA), moderno, cercano y profesional. Interfaz en español (Chile). |
| **RNF-08 Rendimiento y escalabilidad** | Consultas acotadas y paginadas (propuesta: 20 por página, máximo 50); sin `Scan` en solicitudes de usuario; objetivos de latencia a definir tras medir una línea base. |
| **RNF-09 Calidad y definición de terminado** | Una tarea solo se marca completada tras **implementación, prueba y validación**. Un módulo con solo interfaz visual NO se considera terminado. Pruebas: unitarias de reglas de negocio, integración de autorización y e2e de flujos críticos. |
| **RNF-10 Mantenibilidad** | Versiones críticas fijadas (RT-01), *lockfile* versionado, decisiones registradas como ADR, documentación en `docs/` actualizada con cada entrega. |
| **RNF-11 Privacidad y cumplimiento** | Publicar términos de uso y política de privacidad antes del piloto. Revisar con asesoría legal los requisitos de la normativa chilena de protección de datos personales (Ley N.º 19.628 y su modificación por la Ley N.º 21.719). |

---

## 5. Reglas de negocio transversales

| ID | Regla |
|---|---|
| RN-01 | No existe moneda interna, créditos, puntos ni pagos obligatorios entre participantes. |
| RN-02 | Un intercambio es **directo entre dos participantes**. |
| RN-03 | Los acuerdos son voluntarios y sus condiciones quedan registradas de forma transparente (revisiones y *snapshot*). |
| RN-04 | La finalización requiere **ambas** confirmaciones; nadie confirma, acepta ni rechaza por el otro. |
| RN-05 | La reputación se basa únicamente en intercambios completados. |
| RN-06 | La identidad de quien opera proviene siempre del token verificado. |
| RN-07 | Los estados y sus transiciones solo cambian mediante handlers que validan la transición y la versión. |
| RN-08 | Un usuario no puede interactuar consigo mismo (coincidir, proponer, valorar o reportarse). |
| RN-09 | Los usuarios suspendidos no pueden operar ni aparecer en búsquedas o coincidencias. |

---

## 6. Supuestos y decisiones abiertas

El documento fuente deja algunos puntos sin definir. Para no bloquear el desarrollo se propone un **valor por defecto**; cada uno se confirma o ajusta antes de la entrega indicada.

| ID | Tema | Propuesta por defecto | Confirmar antes de |
|---|---|---|---|
| OP-01 | Estados de **Needs** (no listados en el documento) | Mismos que Offers: `DRAFT`, `ACTIVE`, `PAUSED`, `CLOSED`, `MODERATED` | E3 |
| OP-02 | Valores de **modalidad** | `ONLINE`, `IN_PERSON`, `HYBRID` | E3 |
| OP-03 | Significado de `confirmCommitment` | Cada participante confirma que el intercambio se cumplió según el acuerdo (`confirmationType = COMMITMENT_FULFILLED`) | E6 |
| OP-04 | Quién puede ejecutar `startAgreement` | Cualquiera de los dos participantes | E6 |
| OP-05 | Cancelación de acuerdo en curso | Requiere confirmación de la contraparte (REQ-13.2) | E6 |
| OP-06 | Efecto de una disputa | El acuerdo pasa a `DISPUTED` hasta resolución administrativa (REQ-13.4–13.5) | E6 |
| OP-07 | Acciones de resolución de un reporte | `DISMISS`, `RESUME_AGREEMENT`, `CANCEL_AGREEMENT`, `MODERATE_PUBLICATION`, `SUSPEND_USER` | E7 |
| OP-08 | Cantidad de perfiles comerciales por usuario | Sin límite (un propietario por negocio) | E4 |
| OP-09 | Visibilidad de nombre y apellido | Privados; el perfil público usa el nombre público | E3 |
| OP-10 | Comentarios de valoraciones | Visibles públicamente en el perfil del valorado | E7 |
| OP-11 | Política de contraseñas | Mínimo 10 caracteres con mayúscula, minúscula y número | E2 |
| OP-12 | MFA | Fuera del MVP; recomendado para administradores en producción | E8 |
| OP-13 | Límite de archivos | JPEG/PNG/WebP, máximo 5 MB | E3 |
| OP-14 | Cierre automático de necesidades vencidas | Tarea programada diaria (EventBridge) que las pasa a `CLOSED` | E7 |
| OP-15 | **Región AWS** | Confirmar región cercana a Chile y validar que Amplify Hosting (SSR), SES y Cognito estén disponibles en ella | **E1** |
| OP-16 | **SES** | Solicitar salida del modo *sandbox* y verificar dominio (SPF/DKIM) antes del piloto | E2 (staging) / E8 |
| OP-17 | Proveedor Git y estrategia de ramas | `develop` → *staging*, `main` → producción | E1 |
| OP-18 | Documentación de AWS | Usar la documentación de **Amplify Gen 2** (Cognito/AppSync/DynamoDB); AWS publica además un "nuevo Amplify" orientado a Postgres que **no** corresponde a esta especificación | E1 |

---

## 7. Criterios de aceptación del MVP

### 7.1 Funcionales (documento fuente §14)

| ID | El MVP debe demostrar… | Requisitos |
|---|---|---|
| CA-01 | Registro y autenticación mediante Cognito | REQ-01 |
| CA-02 | Creación y edición de perfiles | REQ-02 |
| CA-03 | Registro de negocios | REQ-03 |
| CA-04 | Publicación de ofertas | REQ-05 |
| CA-05 | Registro de necesidades | REQ-06 |
| CA-06 | Búsqueda por categorías | REQ-04, REQ-07 |
| CA-07 | Coincidencias recíprocas | REQ-08 |
| CA-08 | Creación de propuestas | REQ-09 |
| CA-09 | Negociación de condiciones | REQ-10 |
| CA-10 | Aceptación bilateral | REQ-10, REQ-11 |
| CA-11 | Generación de acuerdos | REQ-11 |
| CA-12 | Confirmación de compromisos | REQ-12 |
| CA-13 | Finalización bilateral | REQ-12 |
| CA-14 | Valoraciones | REQ-14 |
| CA-15 | Reportes | REQ-15 |
| CA-16 | Moderación administrativa | REQ-18 |
| CA-17 | Protección de rutas | REQ-01.9, RNF-01 |
| CA-18 | Autorización en AppSync | RNF-01 |
| CA-19 | Permisos mínimos IAM | RNF-03, RT-03 |
| CA-20 | Despliegue funcional en Amplify | RT-01, RT-04, RNF-05 |

### 7.2 Pruebas de seguridad obligatorias

| ID | Prueba | Resultado esperado |
|---|---|---|
| CS-01 | Usuario A intenta editar una publicación de B | Rechazado (403) |
| CS-02 | Usuario A intenta aceptar una propuesta dirigida a B | Rechazado |
| CS-03 | Un usuario intenta modificar un acuerdo ajeno | Rechazado |
| CS-04 | Un usuario intenta asignarse `ADMIN` | Rechazado y sin cambio de grupo |
| CS-05 | Valoración sin acuerdo completado | Rechazada |
| CS-06 | Completar un acuerdo con una sola confirmación | El acuerdo sigue `IN_PROGRESS` |
| CS-07 | Consultas públicas no devuelven correo, teléfono ni datos privados | Campos ausentes |
| CS-08 | Variables `NEXT_PUBLIC_*` y repositorio sin secretos (RT-03) | La verificación de CI pasa |
| CS-09 | `package.json` cumple el pin de Next.js 15.5.x (RT-01) | La verificación de CI pasa |
| CS-10 | Dos aceptaciones o confirmaciones simultáneas | Un solo acuerdo / una sola finalización |

### 7.3 Condiciones de entrega para piloto (documento fuente §18)

Módulos críticos funcionando · Cognito autentica · AppSync aplica autorizaciones · DynamoDB conserva los datos · Lambda ejecuta las reglas de negocio · intercambios se completan bilateralmente · administración funcional · permisos IAM mínimos · aplicación desplegada en Amplify · pruebas críticas aprobadas · **sin errores de seguridad de severidad alta**.

---

## 8. Métricas

**Principal:** intercambios completados por mes.
**Secundarias:** usuarios registrados · perfiles completos · ofertas activas · necesidades activas · coincidencias · propuestas enviadas · propuestas aceptadas · acuerdos completados · usuarios recurrentes · valoración promedio.
**Objetivo ilustrativo del primer piloto:** 100 usuarios registrados · 60 perfiles completos · 30 propuestas · 10 intercambios completados.

---

## 9. Trazabilidad backlog → requisitos

| Backlog | Requisitos | Entrega |
|---|---|---|
| TC-001 Crear proyecto Next.js | RT-01, RT-03, RT-06, RNF-09 | E1 |
| TC-002 Configurar Amplify | RT-01, RT-03, RT-04 | E1 |
| TC-007 Configurar ambientes | RNF-05, RT-04 | E1 (+E8) |
| TC-003 Configurar Cognito | REQ-01, RNF-01 | E2 |
| TC-008 Registro · TC-009 Login · TC-010 Recuperación | REQ-01 | E2 |
| TC-013 Rutas privadas | REQ-01.9, RNF-01 | E2 |
| TC-004 Amplify Data y AppSync · TC-005 Modelos DynamoDB | RT-02, RNF-01, RNF-04 | E3 |
| TC-006 Permisos IAM | RNF-03, RT-03 | E3 |
| TC-011 Perfil personal · TC-039 Archivos (nueva) | REQ-02, REQ-21 | E3 |
| TC-012 Perfil comercial | REQ-03 | E4 |
| TC-014 Categorías · TC-015 Habilidades | REQ-04 | E4 |
| TC-016 Ofertas · TC-017 Necesidades | REQ-05, REQ-06 | E4 |
| TC-018 Búsqueda · TC-019 Filtros | REQ-07 | E4 |
| TC-037 Landing y navegación pública (nueva) | REQ-20 | E4 |
| TC-020 MatchingService | REQ-08 | E5 |
| TC-021 Propuestas · TC-022 Revisiones | REQ-09, REQ-10 | E6 |
| TC-023 Acuerdos · TC-024 Confirmaciones · TC-025 Cancelaciones | REQ-11, REQ-12, REQ-13 | E6 |
| TC-026 Reportes · TC-040 Contacto (nueva) | REQ-15, REQ-17 | E6 |
| TC-027 Valoraciones | REQ-14 | E7 |
| TC-028 Notificaciones | REQ-16 | E7 |
| TC-029 Moderación · TC-030 Administración | REQ-18 | E7 |
| TC-038 Dashboard y navegación privada (nueva) | REQ-19 | E7 |
| TC-031 a TC-036 · TC-041 Observabilidad (nueva) | CA-01…CA-20, CS-01…CS-10, RNF-06, RNF-09 | E8 |
