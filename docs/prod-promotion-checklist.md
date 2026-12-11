# Checklist: pasar de `dev` a `main` (producción)

Se creó el 2026-07-30, cuando `dev` estaba 83 commits adelante de `main`
(toda la sección Status de Proyectos + la auditoría de seguridad de esa
fecha nunca habían salido a producción). Repasar este archivo completo
antes de mergear `dev` → `main` — no asumir que es un merge trivial.

Este archivo se actualiza cada vez que se prepara/ejecuta una promoción a
`main`; no es append-only como `progress/history.md`.

## 1. Migraciones SQL pendientes de aplicar en Supabase **prod**

Todas las migraciones de `supabase/migrations/` posteriores a
`20260717220248_crear_hf_trending.sql` fueron aplicadas solo en Supabase
**dev**, nunca en prod (porque `/proyectos` nunca se desplegó a
producción). Al promover, correrlas en Supabase prod **en este orden**:

1. `20260728120000_crear_projects.sql` — ⚠️ inserta un seed de 4 proyectos
   dummy (Renovación de checkout online, Automatización de reposición de
   stock, App de fidelización de clientes, Optimización de bodegas
   regionales).
2. `20260728140000_reemplazar_seed_projects.sql` — borra esos 4 dummy y
   deja solo 1 proyecto real: "Probador Virtual".
3. `20260729120000_mover_status_a_projects.sql`
4. `20260729180000_cambiar_valores_status_projects.sql` — ⚠️ tiene 3
   `UPDATE ... WHERE id = <uuid hardcodeado>` que solo existen en el
   Supabase de dev donde se escribió. En prod (o cualquier bootstrap desde
   cero) esos UPDATE no matchean ninguna fila, y el
   `ALTER TABLE ADD CONSTRAINT` del final de esta misma migración **falla**
   (la fila del seed queda en `'on_track'`, valor inválido del check
   nuevo). Corregido por la migración siguiente — no se edita este archivo
   porque ya está aplicado en dev (convención de
   `supabase/migrations/README.md`).
5. `20260730120000_bloquear_acceso_anon.sql` — RLS lockdown (hallazgo de
   auditoría de seguridad, ver `specs/supabase-rls-lockdown/`).
6. `20260730160000_corregir_seed_status_por_nombre.sql` — corrige el
   problema del punto 4: hace el mismo `update ... set status = 'piloto'`
   pero filtrando por `name = 'Probador Virtual'` en vez de por id.
   Idempotente (en dev, donde el valor ya es `'piloto'`, no cambia nada) —
   segura de correr en cualquier entorno, incluido un bootstrap desde cero.

Corridas en orden, prod queda con **un solo proyecto real** ("Probador
Virtual", status `piloto`). Los proyectos que existan en dev más allá de
ese (a la fecha de este checklist: "Asistente de ventas Easy 2.0", "Asesor
de proyectos") se cargaron a mano desde la UI de `/proyectos`, **no vía
migración** — no van a aparecer solos en prod. Si se quieren ahí, hay que
volver a cargarlos manualmente desde la UI de prod después del deploy (o
decidir explícitamente que prod arranca solo con "Probador Virtual").

Antes de promover, revisar `ls supabase/migrations/` por si aparecieron
migraciones nuevas después de esta fecha y agregarlas a la lista de arriba.

**Orden código-antes-que-SQL, sin excepción**: desplegar el código de
`main` a producción primero, recién después correr el bloque de
migraciones — si se corre el SQL antes que el código, el CRUD de
equipo/asignaciones/plantillas/logs (y, en el caso de las migraciones 1-4,
todo `/proyectos`) se rompe para quien siga sirviendo el código viejo.

## 2. Variables de entorno a confirmar/crear en el hosting de prod (Vercel u otro)

- **`SUPABASE_SERVICE_ROLE_KEY`** — nueva. La necesita toda ruta
  server-side de `/proyectos` (`app/api/proyectos/**`) y de equipo/
  asignaciones (`app/api/team/**`, `app/api/public/**`, los 5 cron routes,
  `app/api/notify`). Antes de la feature `supabase-rls-lockdown` no hacía
  falta en prod porque `/proyectos` nunca se había desplegado ahí.
- Confirmar que `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  en prod apuntan al proyecto Supabase de **producción**, no al de dev.
- Confirmar que siguen presentes (ya deberían estarlo, pero vale
  reconfirmar en un cutover grande): `PIN`, `JWT_SECRET`, `GMAIL_USER`,
  `GMAIL_PASS`, `CRON_SECRET`, `AA_API_KEY`.

## 3. Pendiente de otra sesión — resolver antes o en el mismo cutover

- ~~`JWT_SECRET` con fallback hardcodeado~~ — resuelto el 2026-07-30, ver
  registro de promociones abajo.

## 4. Registro de promociones

- 2026-07-30: checklist creado, `dev` 83 commits adelante de `main`.
  Ninguna promoción ejecutada todavía.
- 2026-07-30: **promoción ejecutada.** Confirmado por el usuario antes del
  merge: `JWT_SECRET` seteado en Vercel Production, `SUPABASE_SERVICE_ROLE_KEY`
  creada/confirmada en Production, `NEXT_PUBLIC_SUPABASE_URL`/
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` apuntando al proyecto Supabase de prod.
  Se quitó el fallback hardcodeado de `JWT_SECRET` en `lib/auth.ts`,
  `app/api/auth/route.ts`, `app/api/notify/route.ts`, `proxy.ts` (chequeo
  lazy dentro de cada función, no a nivel de módulo, para no romper `next
  build` en entornos sin la env var en build-time) — commit `4327e20` en
  `dev`. `main` avanzó por fast-forward de `90c7143` a `4327e20` (sin
  conflictos, 101 archivos) y se pusheó a `origin/main`.
- 2026-07-30: **migraciones SQL aplicadas en Supabase prod.** No fue un
  solo bloque limpio — dos hallazgos importantes durante la ejecución:
  - **El editor SQL de Supabase no es una transacción única**: ejecuta
    cada sentencia con autocommit (no revierte las anteriores si una
    posterior falla dentro del mismo envío). El primer intento de correr
    el bloque completo de las 6 migraciones falló en el paso 2
    (`column "status" of relation "project_weekly_updates" does not
    exist`) porque un intento previo, no documentado en esta sesión, ya
    había dejado las migraciones 1–3 aplicadas parcialmente en prod.
    Se diagnosticó el estado real con consultas a
    `information_schema.columns`, `pg_constraint`, `pg_policies` y los
    datos de `projects`/`project_kpis`/`project_weekly_updates` antes de
    seguir, en vez de re-correr el bloque completo a ciegas.
  - **Prod tenía una policy extra que dev no tiene**: `members`,
    `assignments`, `templates`, `assignment_logs` tenían tanto
    `"anon full access"` (la que sí está en el historial de migraciones)
    como `"anon_all"` (mismo efecto — `ALL` para `anon` — pero de origen
    desconocido, no viene de ningún archivo en `supabase/migrations/`,
    probablemente de una configuración manual anterior a la convención de
    migraciones de este repo). El script de la migración 5 solo borraba
    `"anon full access"` por nombre — de haberlo corrido tal cual, la
    migración habría "tenido éxito" sin errores pero **`anon_all` habría
    seguido dando CRUD completo**, dejando el hallazgo crítico de la
    auditoría sin resolver en prod pese a que todo parecía estar bien.
    Se agregó `drop policy if exists "anon_all"` a las 4 tablas
    confidenciales antes de correr.
  - Estado final verificado con las mismas consultas de diagnóstico:
    `projects` tiene 1 fila real ("Probador Virtual", `status = 'piloto'`,
    con sus 3 KPIs y 1 avance semanal intactos); `members`/`assignments`/
    `templates`/`assignment_logs` sin ninguna policy para `anon` (deny
    total); `news_items`/`ai_models`/`research_papers`/`hf_trending` con
    únicamente `"anon read access"` (`SELECT`).
  - QA end-to-end en prod con el PIN de producción: ✅ confirmado por el
    usuario tras el incidente y fix descritos abajo.

- 2026-07-30: **incidente post-cutover — "no muestra nada" en prod.**
  Justo después de las migraciones SQL, el usuario reportó que ninguna
  sección cargaba datos: noticias, State of AI, calendario de asignados,
  equipo, log de cambios, todo vacío. Diagnóstico (con las herramientas
  MCP de Vercel, no solo curl — este sandbox no llega directo a
  `*.vercel.app`, hace falta `web_fetch_vercel_url`/`get_access_to_vercel_url`):
  - Primera hipótesis descartada: Deployment Protection de Vercel. El
    usuario confirmó con captura que "Vercel Authentication" y "Password
    Protection" estaban ambas apagadas — no era esto (el 403 inicial que
    vi era de la red del propio sandbox, no de Vercel).
  - Causa real: `GET /api/public/news` y `/api/public/ai-models`
    devolvían `500 {"error":"Invalid API key"}` — el error textual de
    Supabase cuando la key no corresponde al proyecto de la URL dada.
    `SUPABASE_SERVICE_ROLE_KEY` y/o `NEXT_PUBLIC_SUPABASE_URL` en Vercel
    **Production** no eran del mismo proyecto de Supabase (pese a que el
    usuario los había confirmado/creado antes del cutover). Como tras
    `supabase-rls-lockdown` **todas** las rutas (públicas y protegidas)
    pasan por `getSupabaseAdmin()`, un solo par de env vars mal
    emparejado rompía absolutamente todo a la vez — de ahí que pareciera
    "se perdieron todos los datos" cuando en realidad ninguna tabla se
    tocó.
  - Hallazgo colateral, no arreglado todavía: `app/api/team/logs/route.ts`
    devuelve `tableError: true` ante **cualquier** error de Supabase (no
    solo "tabla no existe"), y `ChangeLog.tsx` lo renderiza siempre como
    "Tabla no encontrada" con un `CREATE TABLE` sugerido — con este
    incidente, ese mensaje confundió más de lo que ayudó (la tabla sí
    existía). Candidato a mejora futura: distinguir el código de error de
    Postgres (`42P01`) del resto en vez de un catch-all genérico.
  - Fix: el usuario corrigió `SUPABASE_SERVICE_ROLE_KEY`/
    `NEXT_PUBLIC_SUPABASE_URL` en Vercel Production contra el dashboard
    real de Supabase prod y redesplegó. Confirmado funcionando de nuevo
    end-to-end.

- 2026-08-07: **promoción ejecutada.** `dev` estaba 33 commits adelante de
  `main` (feature `project-hero-lego-animation` completa — escena 3D LEGO
  en el hero de la home — más dos cambios de copy: headline "Just do it!"
  y botón "Asignados"). Revisado antes de promover: sin migraciones SQL
  nuevas en `supabase/migrations/` desde el 2026-07-30 (mismos 7 archivos
  ya aplicados en prod); sin variables de entorno nuevas (toda la feature
  es frontend puro, sin rutas server-side nuevas); `lib/featureFlags.ts`
  ya idéntico en `main` y `dev` (`proyectosStatusVisible: true`). `npm run
  verify` (lint + build + 87 tests + check-sdd-state) en verde sobre `dev`
  antes de promover. `main` avanzó por fast-forward de `df8840f` a
  `11a6d6e` (sin conflictos) vía `git push origin origin/dev:main`. Sin
  bloque de SQL que correr en este cutover.

- 2026-08-07: **promoción ejecutada.** `dev` estaba 7 commits adelante
  de `main` (ajustes iterativos sobre el hero LEGO 3D: altura de piezas
  +20%/+30%/+20%, fix de fidelidad de color del azul vs. `--color-primary`,
  microinteracción del cubo completo más notoria, y solapamiento de
  etapas de ensamblado). Mismo chequeo que la promoción anterior: sin
  migraciones SQL nuevas, sin variables de entorno nuevas (todo frontend
  puro), `lib/featureFlags.ts` sin diff entre ramas. `npm run verify` en
  verde sobre `dev` antes de promover. `main` avanzó por fast-forward de
  `11a6d6e` a `34415bb` (sin conflictos) vía `git push origin
  origin/dev:main`. Sin bloque de SQL que correr en este cutover.

- 2026-08-07: **promoción ejecutada.** `dev` estaba 5 commits adelante de
  `main` (loop de ensamblado del hero LEGO 3D: arma → rebobina → vuelve a
  armar hasta la primera interacción del usuario; Final Lock simultáneo en
  vez de secuencial; se quitó la espera de 5s antes del rebobinado; fix del
  giro de cámara para que no cambie de dirección entre armado y
  desarmado). Mismo chequeo que las promociones anteriores: sin
  migraciones SQL nuevas, sin variables de entorno nuevas (todo frontend
  puro), `lib/featureFlags.ts` sin diff entre ramas. `npm run verify` en
  verde sobre `dev` antes de promover. `main` avanzó por fast-forward de
  `34415bb` a `1e5f902` (sin conflictos) vía `git push origin
  origin/dev:main`. Sin bloque de SQL que correr en este cutover.

- 2026-08-07: **promoción ejecutada.** `dev` estaba 2 commits adelante de
  `main` (fix del hero LEGO 3D: las piezas dejaban de girar durante el
  rebobinado — el reset de fase a "idle" ahora ocurre por pieza en cuanto
  cada una termina su propio recorrido de reversa, en vez de esperar a que
  todo el timeline llegue a t=0). Mismo chequeo que las promociones
  anteriores: sin migraciones SQL nuevas, sin variables de entorno nuevas
  (todo frontend puro), `lib/featureFlags.ts` sin diff entre ramas. `npm
  run verify` en verde sobre `dev` antes de promover. `main` avanzó por
  fast-forward de `1e5f902` a `8d5ef3d` (sin conflictos) vía `git push
  origin origin/dev:main`. Sin bloque de SQL que correr en este cutover.

- 2026-09-02: **promoción ejecutada.** `dev` estaba 2 commits adelante de
  `main` (registro de la promoción anterior en este checklist, más el
  cambio de flag para ocultar de nuevo la sección Status de Proyectos:
  `proyectosStatusVisible: true → false` en `lib/featureFlags.ts`, a
  pedido del usuario). Mismo chequeo que las promociones anteriores: sin
  migraciones SQL nuevas desde `20260730160000` (mismos 7 archivos ya
  aplicados en prod), sin variables de entorno nuevas (cambio de flag
  puro, sin rutas server-side nuevas). `npm run verify` (lint + build + 87
  tests + check-sdd-state) en verde sobre `dev` antes de promover. `main`
  avanzó por fast-forward de `8d5ef3d` a `779464b` (sin conflictos) vía
  `git push origin origin/dev:main`. Sin bloque de SQL que correr en este
  cutover.

- 2026-09-02: **promoción ejecutada.** `dev` estaba 2 commits adelante de
  `main` (registro de la promoción anterior en este checklist, más un
  refactor puro: se sacaron los parámetros `camera`/`controls` sin uso de
  `buildMasterTimeline`/`MasterTimelineParams` en
  `app/components/lego/timeline.ts`, que dejaban 2 warnings de lint —
  restos de la refactorización que movió el giro de cámara fuera del
  timeline de GSAP en una promoción anterior). Sin migraciones SQL nuevas,
  sin variables de entorno nuevas, sin cambio de comportamiento. `npm run
  verify` en verde (lint ahora en 0 warnings) sobre `dev` antes de
  promover. `main` avanzó por fast-forward de `779464b` a `865bfb4` (sin
  conflictos) vía `git push origin origin/dev:main`. Sin bloque de SQL que
  correr en este cutover.

- 2026-10-23: **promoción ejecutada.** `dev` estaba 3 commits adelante de
  `main` (registro de la promoción anterior en este checklist, más la
  feature "volver a girar la ruleta al llegar al último turno asignado":
  banner con botón en `app/components/Schedule.tsx` que aparece cuando
  queda 1 o 0 turnos con integrante asignado en "Próximos viernes", con un
  fix sobre la primera versión porque la condición original contaba
  también las filas "Sin asignar" precargadas y nunca se disparaba — ahora
  cuenta solo turnos con `memberId`; de paso se quitó el texto "Gira la
  ruleta para asignar" de esas filas vacías, que no era un botón real y
  generaba confusión). Sin migraciones SQL nuevas desde `20260730160000`
  (mismos 7 archivos ya aplicados en prod), sin variables de entorno
  nuevas (cambio de frontend puro, sin rutas server-side nuevas), sin diff
  en `lib/featureFlags.ts` entre ramas. `npm run verify` (lint + build + 87
  tests + check-sdd-state) en verde sobre `dev` antes de promover. `main`
  avanzó por fast-forward de `865bfb4` a `9219ed0` (sin conflictos) vía
  `git push origin origin/dev:main`. Sin bloque de SQL que correr en este
  cutover.

- 2026-11-30: **promoción ejecutada.** `dev` estaba 10 commits adelante de
  `main` (feature completa "Vacaciones del equipo": calendario mensual/
  semanal/anual de vacaciones por integrante, con bloques de color por
  persona, tarjetas resumen, filtro por integrante (selección única, salta
  al mes de su vacación más próxima al activarse), alta/edición/
  eliminación con conteo de días hábiles, y varias iteraciones de ajuste
  pedidas por el usuario tras probarla: fix del filtro de integrante, se
  quitaron los estados "Aprobada"/"Pendiente de aprobación" y el filtro de
  período para simplificar la UI, restyle del formulario para igualar los
  demás formularios de la app — dropdown propio de integrante en vez de
  `<select>` nativo, hovers consistentes —, unificación de color de ícono
  en las tarjetas resumen, y recalibración del umbral de "baja
  disponibilidad" de porcentaje del equipo total a un número fijo de
  ausencias (3+), porque con el cálculo por % casi nunca se disparaba en
  equipos de tamaño normal). `npm run verify` (lint + build + 93 tests +
  check-sdd-state) en verde sobre `dev` antes de promover. `main` avanzó
  por fast-forward de `7f9e00f` a `b8b5384` (sin conflictos) vía
  `git push origin origin/dev:main`. Sin variables de entorno nuevas (usa
  el mismo `SUPABASE_SERVICE_ROLE_KEY` ya configurado en Production desde
  la promoción del 2026-07-30); sin diff en `lib/featureFlags.ts` entre
  ramas.
  - **Bloque de SQL para Supabase prod**, a diferencia de los cutovers
    anteriores desde 2026-08-07:
    `supabase/migrations/20261130120000_crear_vacations.sql` — crea la
    tabla `vacations` (RLS habilitado, sin policy para `anon`, mismo
    patrón que `members`/`assignments`/`templates`/`assignment_logs`
    desde `20260730120000_bloquear_acceso_anon.sql`). Confirmado por el
    usuario: migración aplicada en el Supabase de prod.

- 2026-11-30: **promoción ejecutada.** `dev` estaba 2 commits adelante de
  `main` (registro de la promoción anterior en este checklist, más un
  cambio de copy puro: el eyebrow sobre el título de `/vacaciones` pasó de
  "Equipo" a "Visión general"). Sin migraciones SQL nuevas, sin variables
  de entorno nuevas, sin diff en `lib/featureFlags.ts`. `npm run verify`
  (lint + build + 93 tests + check-sdd-state) en verde sobre `dev` antes
  de promover. `main` avanzó por fast-forward de `b8b5384` a `c35b24b`
  (sin conflictos) vía `git push origin origin/dev:main`. No se agregó
  ninguna migración nueva en este cutover; el bloque de SQL de la
  promoción anterior (`20261130120000_crear_vacations.sql`) quedó
  confirmado como aplicado en el Supabase de prod por el usuario.

- 2026-11-30: **promoción ejecutada.** `dev` estaba 3 commits adelante de
  `main` (dos registros de checklist de promociones anteriores, más un
  fix de datos: con usuarios reales cargando vacaciones en prod, la
  tarjeta "Próximas vacaciones" contaba solicitudes en vez de personas
  — 7 personas cargadas mostraban 8 porque una tenía dos períodos
  futuros — se corrigió para deduplicar por integrante, igual que "De
  vacaciones ahora"). Sin migraciones SQL nuevas, sin variables de
  entorno nuevas, sin diff en `lib/featureFlags.ts`. `npm run verify`
  (lint + build + 93 tests + check-sdd-state) en verde sobre `dev` antes
  de promover. `main` avanzó por fast-forward de `c35b24b` a `7adb366`
  (sin conflictos) vía `git push origin origin/dev:main`. Sin bloque de
  SQL que correr en este cutover.

- 2026-12-11: **promoción ejecutada.** `dev` estaba 2 commits adelante de
  `main` (registro de la promoción anterior en este checklist, más un fix
  del refresco diario de State of AI: fallaba con 502 desde el 2026-11-05
  porque Artificial Analysis reorganizó su API v2 y
  `/api/v2/data/llms/models` dejó de existir. Ahora usa
  `/api/v2/language/models/free` con paginación, lee velocidad/latencia
  desde `performance`/`performance_v3`, calcula el precio blended 3:1 si
  no viene, deja de escribir `math_index`, y el workflow usa
  `curl --fail-with-body` para mostrar el error real). Promoción
  confirmada por el usuario. Sin migraciones SQL nuevas, sin variables de
  entorno nuevas (usa el mismo `AA_API_KEY` de Production), sin diff en
  `lib/featureFlags.ts`. `npm run verify` (lint + build + 99 tests +
  check-sdd-state) en verde sobre `dev` antes de promover. `main` avanzó
  por fast-forward de `7adb366` a `85bdb89` (sin conflictos) vía
  `git push origin origin/dev:main`. Verificado en prod: corrida manual
  del workflow "Refresh State of AI" en verde, `{"ok":true,"upserted":792}`.
  Sin bloque de SQL que correr en este cutover.
