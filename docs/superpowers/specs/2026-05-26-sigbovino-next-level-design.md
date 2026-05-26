# SIGBOVINO — Diseño "Next Level"

**Fecha:** 2026-05-26
**Estado:** Propuesta — pendiente de aprobación del usuario
**Autor:** Claude (brainstorming con Jhonatan)

---

## 1. Contexto y motivación

SIGBOVINO es un sistema de gestión bovina (Next.js 15 + React 19 + Tailwind 4 + Supabase). El plan original (`doc/PLAN_SIGBOVINO (1).md`, 1488 líneas) definía 10 fases con módulos para cattle, sheds, milk, vaccinations, reproduction, reports, audit y auth.

Una auditoría reciente reveló:
- Módulos núcleo (auth, reproduction, users) están ✅
- Múltiples módulos están ⚠️ parciales (cattle, milk, vaccinations, sheds, reports)
- Áreas críticas están ❌ (audit log real, foto de animal, `dataService` unificado, migrations versionadas, modo seed/live)
- UI funcional pero genérica (Tailwind estándar con tinte verde, sin charts, sin skeletons, con `alert()` y `confirm()` nativos, estilos inline mezclados con utilidades, sin command palette ni PWA)

Este spec define el trabajo para:
1. **Cerrar todas las brechas funcionales del plan**
2. **Rediseñar la UI a estética "Tech-agro / Linear-style minimal"**
3. **Añadir 3 features wow**: charts ricos, ficha de animal cinematográfica, PWA con captura offline
4. **Unificar la persistencia en Supabase** (decisión del propietario: simplifica stack, una sola fuente de verdad)

El usuario foco del rediseño es el **admin/dueño** (visión 360° de la finca).

---

## 2. Decisión arquitectónica clave: **Supabase como única plataforma de datos**

> **Esto cambia el plan original.** El plan describía 3 backends (Postgres + Vercel Blob auditoría + Vercel Blob archivos). El propietario decidió consolidar todo en Supabase. Esta sección documenta la decisión y sus consecuencias.

### Qué se mueve a Supabase

| Concepto | Antes (plan original) | Ahora (esta propuesta) |
|---|---|---|
| Datos transaccionales | Postgres directo (`postgres` driver) | **Supabase Postgres** (vía `@supabase/supabase-js` server-side + `service_role` key, con RLS off para servicios de servidor) |
| Auditoría append-only | Vercel Blob particionado por mes (`audit/YYYYMM.json`) | **Tabla Postgres `audit_log`** (append-only, índices por entidad/fecha/usuario) |
| Foto de animales | Vercel Blob privado + `/api/files?path=` | **Supabase Storage** bucket `cattle-photos` (privado, URL firmada bajo demanda) |
| Certificados de vacunación | Vercel Blob | **Supabase Storage** bucket `vaccination-certificates` (privado, URL firmada). *Ya está así; se mantiene.* |
| Documentos varios | Vercel Blob | **Supabase Storage** bucket `documents` |

### Dependencias a remover
- `@vercel/blob` del `package.json`
- `lib/dataService.ts` actual (vestigial del template "Hola Mundo")
- `lib/blobAudit.ts`, `lib/blobFiles.ts` (no se crean — se evita complejidad)
- Endpoint `/api/files?path=` (no se crea — Supabase entrega URLs firmadas)
- Los 8 docs `VERCEL_BLOB_*.md` de la raíz (obsoletos)

### Lo que sí permanece de Vercel
- Hosting de la app (Vercel + Fluid Compute)
- Routing Middleware (auth check)
- Variables de entorno
- ISR / Cache Components (si se usan)

### Implicaciones de seguridad
- **RLS off para acceso server-side** con `service_role` (las API routes son el "guard" — ya lo son hoy con `withAuth` + `withRole`).
- **RLS on para acceso anónimo/cliente** (no aplicaría a SIGBOVINO porque todo va vía API routes — el frontend nunca habla con Supabase directo).
- **URLs firmadas** para Storage con TTL corto (5 min) cuando se sirvan a UI.
- **Auditoría** indexada por `(entity_type, entity_id, created_at)` y `(actor_user_id, created_at)`.

---

## 3. Alcance completo (6 áreas)

### Área A — Cierre arquitectónico (P0)

**A1. `lib/dataService.ts` real (Supabase-only)**
Punto único de acceso a datos. Reemplaza el archivo vestigial actual. Expone:
```ts
// lib/dataService.ts (esqueleto)
export const db = {
  cattle: { list, getById, create, update, delete: remove, uploadPhoto, listByShed },
  sheds: { list, getById, create, update, delete: remove },
  milk: { list, register, history, compare, monthSummary },
  vaccinations: { list, register, registerBulk, uploadCertificate, alertsDueSoon },
  reproduction: { list, registerEvent, timeline },
  reports: { health, fiscal, comparative, generatePdf, generateExcel },
  users: { list, create, suspend, delete: remove, resetPassword },
  audit: { record, query },  // ← ahora va a tabla audit_log
  files: { signedUrl, upload, delete: remove },  // ← ahora va a Supabase Storage
};
```
Cada servicio `lib/*Service.ts` se refactoriza para depender de `db.*` y NO importar Supabase directo. Esto es la regla arquitectónica central.

**A2. Auditoría real en tabla `audit_log`**
Esquema:
```sql
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_user_id UUID REFERENCES users(id),
  actor_email TEXT NOT NULL,            -- denormalizado por si se borra el user
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,                 -- 'create' | 'update' | 'delete' | 'login' | ...
  entity_type TEXT NOT NULL,            -- 'cattle' | 'shed' | 'milk' | ...
  entity_id TEXT,                       -- nullable para acciones globales
  diff JSONB,                           -- { before, after } o { fields_changed: [...] }
  metadata JSONB,                       -- IP, user agent, etc.
  CONSTRAINT audit_log_no_update CHECK (false) NOT VALID  -- append-only via trigger
);
CREATE INDEX idx_audit_entity ON audit_log (entity_type, entity_id, occurred_at DESC);
CREATE INDEX idx_audit_actor ON audit_log (actor_user_id, occurred_at DESC);
CREATE INDEX idx_audit_action ON audit_log (action, occurred_at DESC);
```
Trigger `BEFORE UPDATE OR DELETE` que lanza `RAISE EXCEPTION` (append-only). `recordAudit()` (hoy vacío en `lib/auditService.ts:106`) se implementa con un `INSERT` a esta tabla. Se borra la tabla `cattle_audit` actual (limitada a cattle).

**A3. Migrations versionadas**
- Crear `supabase/migrations/` con nomenclatura `YYYYMMDDHHMMSS_<descr>.sql` (la del CLI de Supabase).
- Migrar el SQL embebido en `app/api/setup-database/route.ts` a archivos versionados.
- Tabla `_migrations` (id, name, applied_at) para rastrear.
- Endpoints `/api/system/{bootstrap,diagnose,mode}` y página `/admin/db-setup` (admin-only).
- `getSystemMode()` lee de tabla `system_config (key, value)` → modo `seed` o `live`.
- Banner `<SeedModeBanner>` arriba del layout si modo = `seed`.

**A4. RBAC consistente (matriz del plan)**

| Recurso | Admin | Veterinario | Operario |
|---|---|---|---|
| `cattle` CRUD | ✅ | ✅ (no delete) | ❌ (read only) |
| `sheds` CRUD | ✅ | ❌ | ❌ |
| `milk` register | ✅ | ❌ | ✅ |
| `vaccinations` register | ✅ | ✅ | ❌ |
| `reproduction` register | ✅ | ✅ | ❌ |
| `reports` view | ✅ | ✅ | ❌ |
| `users` CRUD | ✅ | ❌ | ❌ |
| `audit` view | ✅ | ❌ | ❌ |

Aplicar `withRole([...])` en TODOS los endpoints API según matriz. Eliminar el hardcoded `admin-only` actual en `cattle` y agregar `withRole(['admin','operario'])` en `milk`.

**A5. `lib/files.ts` con Supabase Storage**
```ts
export const files = {
  uploadCattlePhoto(cattleId: string, file: File): Promise<{ path: string }>,
  uploadVaccinationCertificate(vaccinationId: string, file: File): Promise<{ path: string }>,
  signedUrl(path: string, ttlSec = 300): Promise<string>,
  delete(path: string): Promise<void>,
};
```
Cubre `cattle-photos`, `vaccination-certificates`, `documents`. La UI nunca recibe el path crudo — siempre URL firmada con TTL de 5 min.

---

### Área B — Páginas funcionales faltantes (P1)

| Ruta | Estado actual | Qué construir |
|---|---|---|
| `app/cattle/new/page.tsx` | ❌ no existe | Formulario completo (todos los campos + foto + selector dam/sire) |
| `app/cattle/[id]/page.tsx` | ❌ no existe | **Ficha cinematográfica** con tabs (ver sección 5) |
| `app/cattle/[id]/edit/page.tsx` | ❌ no existe | Reusa form de `new` con prefill |
| `app/sheds/new/page.tsx` | ❌ no existe | Form básico (nombre, tipo, capacidad, descripción) |
| `app/sheds/[id]/page.tsx` | ❌ no existe | Detalle + lista de animales en esa bodega |
| `app/milk/history/page.tsx` | ❌ no existe | Histórico filtrado + gráfica + export Excel |
| `app/vaccinations/new/page.tsx` | ❌ no existe | Form vacunación individual + masiva |
| `app/admin/audit/page.tsx` | ⚠️ placeholder | Tabla real con filtros (entity, actor, action, rango fechas) + paginación |
| `app/admin/db-setup/page.tsx` | ❌ no existe | UI para ejecutar migrations, ver diagnóstico, cambiar modo seed/live |

Total: 9 páginas nuevas. Todas siguen el sistema de diseño definido en sección 4.

---

### Área C — Features de dominio que faltan (P0)

**C1. Foto del animal**
- Endpoint `POST /api/cattle/[id]/photo` → `db.files.uploadCattlePhoto()`
- Endpoint `GET /api/cattle/[id]/photo` → devuelve URL firmada
- UI: dropzone con preview en la ficha (drag-and-drop, recorte cuadrado opcional)
- Campo `photo_path` en tabla `cattle` (TEXT nullable)

**C2. Certificados de vacunación → Storage**
- `lib/vaccinationService.ts:353` ya usa Supabase Storage pero bucket `sig-bovino-media`. Renombrar a `vaccination-certificates` y consolidar bajo `lib/files.ts`.
- UI: link "Ver certificado" → abre URL firmada en tab nueva.

**C3. Dashboard pendings reales**
`app/api/dashboard/route.ts:67` tiene `pending.milk_production` y `observations` hardcoded en `0`. Implementar:
- `pending.milk_production` = animales hembra activos sin registro de leche hoy (count)
- `observations` = vacunas próximas a vencer en ≤7 días (count, reusa lógica RN-14)

**C4. `/api/milk/compare`**
Endpoint que recibe `?animal_id=&from=&to=` y devuelve datos para `MilkChart` (serie temporal + delta% + alerta RN-12 si caída >20%).

---

### Área D — Rediseño UI Tech-agro / Linear-style minimal (P0)

#### D1. Design tokens (CSS variables en `globals.css`)

```css
:root {
  /* Backgrounds */
  --bg-base: #FAFAFA;
  --bg-elevated: #FFFFFF;
  --bg-subtle: #F4F4F5;
  --bg-overlay: rgba(10, 10, 10, 0.6);

  /* Surfaces */
  --surface: #FFFFFF;
  --surface-hover: #F8F8F8;
  --surface-active: #F0F0F0;

  /* Borders */
  --border-default: #E4E4E7;
  --border-strong: #D4D4D8;
  --border-focus: #00D26A;

  /* Text */
  --ink-primary: #0A0A0A;
  --ink-secondary: #52525B;
  --ink-tertiary: #A1A1AA;
  --ink-on-accent: #0A0A0A;

  /* Accent (verde lime: identidad agro) */
  --accent-default: #00D26A;
  --accent-hover: #00B85C;
  --accent-active: #009A4E;
  --accent-subtle: #E6FAF1;

  /* Secondary (azul: para info / links) */
  --info-default: #5B7CFA;
  --info-subtle: #EEF1FE;

  /* States */
  --success: #00D26A;
  --warning: #F59E0B;
  --danger: #EF4444;
  --danger-subtle: #FEF2F2;

  /* Effects */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.04);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.06);
  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.10);
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
}

.dark {
  --bg-base: #0A0A0A;
  --bg-elevated: #111113;
  --bg-subtle: #18181B;
  --surface: #111113;
  --surface-hover: #18181B;
  --surface-active: #1F1F23;
  --border-default: #27272A;
  --border-strong: #3F3F46;
  --ink-primary: #FAFAFA;
  --ink-secondary: #A1A1AA;
  --ink-tertiary: #71717A;
  --accent-subtle: rgba(0, 210, 106, 0.12);
  --info-subtle: rgba(91, 124, 250, 0.12);
  --danger-subtle: rgba(239, 68, 68, 0.12);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.30);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.40);
  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.50);
}
```

#### D2. Tipografía
- **Display + body**: `Geist` (Vercel Sans). Pesos: 400 / 500 / 600 / 700.
- **Mono** (números, IDs, código): `Geist Mono` 400 / 500.
- Eliminar `Space Grotesk` y `Manrope`.
- Tabular nums para todas las cifras en tablas/charts.

#### D3. Refactor de componentes (`components/ui/`)

| Componente | Cambios |
|---|---|
| `Button` | Variantes: `primary` (verde lime), `secondary` (border), `ghost`, `danger`. Tamaños: xs / sm / md / lg. Loading state mejorado. ARIA `aria-busy`. Iconos a izq/der. |
| `Card` | Solo 1 variante. Subcomponentes: `Card.Header`, `Card.Body`, `Card.Footer`. |
| `Badge` | Variantes: `neutral`, `accent`, `success`, `warning`, `danger`, `info`. Dot variant. |
| `Modal` | Tamaños: `sm` / `md` / `lg` / `xl` / `fullscreen`. Subcomponentes Header/Body/Footer. Focus trap. ESC cierra. |
| `Table` | **Reescritura**: sticky header, sort por columna, hover real, row click, densidad compacta/normal, empty/loading/error states integrados, paginación. |
| `EmptyState` | Múltiples ilustraciones por contexto (cattle, milk, vaccinations, reports, audit). Acción primaria + secundaria. |
| `Skeleton` | **Nuevo**. Variantes: text, rect, circle, table, card. Animación shimmer. |
| `Toast` | Ya existe — solo ajustar tokens. |
| `Icons` | Ya usa lucide-react — solo ajustar pesos a `strokeWidth={1.5}`. |
| **Nuevos** | `Tabs`, `Tooltip`, `Popover`, `ConfirmDialog`, `Drawer`, `KpiCard`, `Sheet` |

#### D4. Layout

- **Sidebar fijo (240px)** en desktop con: logo, nav primaria, separador, nav secundaria (settings/audit), user menu abajo.
- **Topbar minimal** (56px): breadcrumb a la izq, búsqueda global al centro, theme toggle + notif + avatar a la der.
- **Móvil**: sidebar drawer + bottom nav (5 items principales).
- **Densidad de info**: máxima (Linear-style). Sin padding excesivo.

#### D5. Limpieza visual
- Eliminar TODOS los estilos hex inline (`style={{color: '#2D5016'}}` en `app/dashboard/page.tsx:93,219,235`). Migrar a CSS vars.
- Eliminar TODOS los `alert()` y `confirm()` nativos. Reemplazar por `Toast` (info/warning) y `ConfirmDialog` (acciones destructivas).
- Skeletons en TODAS las páginas con fetch (no más spinners pelados).

---

### Área E — Wow features (P1)

#### E1. Charts con recharts

Instalar `recharts`. Componentes nuevos en `components/charts/`:

| Componente | Uso | Datos |
|---|---|---|
| `MilkChart` | Producción de un animal a lo largo del tiempo | `[{date, am, pm, total}]` |
| `MilkTrendChart` | Tendencia de toda la finca (línea + área) | `[{date, total, avg, target}]` |
| `MilkComparisonChart` | Comparativo entre animales (bar chart) | `[{animal_id, name, avg}]` |
| `ProductionByShedChart` | Producción por bodega (donut) | `[{shed, total}]` |
| `VaccinationCoverageChart` | Cobertura % por vacuna (stacked bar) | `[{vaccine, covered, pending}]` |
| `KpiSparkline` | Mini-charts en KpiCard del dashboard | `[number]` |

Todos respetan tokens (`--accent-default`, `--ink-primary`), tabular-nums, dark mode.

#### E2. Ficha de animal cinematográfica (`app/cattle/[id]/page.tsx`)

Layout:
```
┌─────────────────────────────────────────────────────────────┐
│  ← Volver                                  [Editar] [⋯]    │
├─────────────────────────────────────────────────────────────┤
│  ┌──────┐  ARETE-1284                          ● Activa    │
│  │      │  Lucero                                          │
│  │ FOTO │  ♀  Holstein  ·  3 años 4 meses                  │
│  │      │  Bodega: Establo Norte                           │
│  └──────┘                                                   │
│           [Producción ↑12%] [Vacunación al día] [Gestante] │
├─────────────────────────────────────────────────────────────┤
│  [General] [Salud] [Reproducción] [Producción] [Genealogía]│
├─────────────────────────────────────────────────────────────┤
│  (contenido del tab activo)                                 │
└─────────────────────────────────────────────────────────────┘
```

**Tabs:**
- **General**: datos demográficos, foto editable, ubicación, peso histórico, notas.
- **Salud**: timeline vertical de eventos (vacunas, tratamientos, observaciones). Filtro por tipo.
- **Reproducción**: timeline horizontal con eventos (servicio, preñez, parto). Próximo parto si gestante.
- **Producción**: `MilkChart` de los últimos 90 días + tabla de últimos 30 registros + alerta RN-12 si aplica.
- **Genealogía**: árbol interactivo 3 generaciones (padre/madre/abuelos) clickeable. Hijos abajo.

Cada tab carga lazy (Server Component si se puede, o `<Suspense>` + skeleton).

#### E3. PWA con captura offline

- `app/manifest.ts` (Next.js 15 nativo) con icons, theme color, display=standalone, start_url=`/dashboard`.
- Service worker mínimo (Workbox o nativo) que cachea: shell de la app + endpoints GET de cattle list.
- **Captura offline de producción láctea**:
  - Form de `app/milk/page.tsx` guarda en IndexedDB si offline (con flag `synced: false`).
  - Banner persistente "X registros sin sincronizar" mientras haya pendientes.
  - Al volver online: sincronización automática vía Background Sync API (fallback: botón "Sincronizar" en el banner).
- Indicador online/offline en topbar (dot verde/gris).
- Probado en Lighthouse PWA score ≥ 90.

---

### Área F — Limpieza y bugs (P0, paralelo al resto)

**Archivos a borrar:**
- `build_output.txt`
- `check-sheds.js`, `create-reproduction-table.js`, `create-vaccination-tables.js` (raíz)
- `app/vaccinations/old-page.tsx`
- `components/HolaMundo.tsx`, `components/AnimatedText.tsx`
- `lib/dataService.ts` (vestigial) — se reescribe completo
- `app/api/data/route.ts`, `app/api/config/route.ts`
- `GUIA_VERCEL_BLOB_RAPIDO.md`, `VERCEL_BLOB_QUICKSTART.md`, `VERCEL_BLOB_STATUS.md`, `doc/VERCEL_BLOB_*.md` (3 más), `doc/RESUMEN_VERCEL_BLOB.md`
- Dependencia `@vercel/blob` de `package.json`

**Bugs a corregir:**
- [app/api/auth/login/route.ts:73](../../../app/api/auth/login/route.ts#L73) — agregar redirect a `/change-password` si `must_change_password`.
- [app/api/cattle/[id]/route.ts:115](../../../app/api/cattle/[id]/route.ts#L115) — `context.user` no existe; usar el `user` del closure de `withAuth`.
- [app/cattle/page.tsx:162-176](../../../app/cattle/page.tsx#L162-L176) — `useEffect` duplicado que hace doble fetch a `/api/auth/me`. Eliminar el segundo.
- [middleware.ts](../../../middleware.ts) — agregar verificación JWT real y rol para `/admin/*` (hoy solo chequea presencia de cookie).

**Refactor de calidad:**
- Reemplazar 62 ocurrencias de `any` por tipos reales (en `withAuth`, handlers, servicios).
- Validación Zod en TODOS los endpoints (incluyendo `GET` con searchParams y `app/api/sheds/route.ts`, `app/api/users/[id]/route.ts`).
- Eliminar doble validación duplicada (API + service parsean el mismo schema).
- Manejo de errores con clases tipadas (no `error.message.includes()`).

**Tests (mínimo viable):**
- Instalar `vitest` + `@testing-library/react`.
- Tests para: `lib/auth.ts` (JWT verify), `lib/validators.ts` (cada schema), `lib/cattleService.ts` (RN-04 anti-ciclos genealogía), `lib/milkProductionService.ts` (RN-12 alerta caída), `lib/auditService.ts` (insert correcto).
- CI: agregar `npm run test` al workflow de GitHub Actions.

---

## 4. Estructura de archivos final (visión target)

```
app/
  (auth)/
    login/page.tsx                    ✅
    change-password/page.tsx          ✅
  (app)/                              ← nuevo grupo de rutas autenticadas
    dashboard/page.tsx                ⚠️ refactor
    cattle/
      page.tsx                        ⚠️ refactor (lista + filtros)
      new/page.tsx                    ❌ nuevo
      [id]/
        page.tsx                      ❌ ficha cinematográfica
        edit/page.tsx                 ❌ nuevo
    sheds/
      page.tsx                        ⚠️ refactor
      new/page.tsx                    ❌ nuevo
      [id]/page.tsx                   ❌ nuevo
    milk/
      page.tsx                        ⚠️ refactor (captura rápida)
      history/page.tsx                ❌ nuevo
    vaccinations/
      page.tsx                        ⚠️ refactor
      new/page.tsx                    ❌ nuevo
    reproduction/
      page.tsx                        ✅
    reports/
      page.tsx                        ⚠️ refactor
    admin/
      audit/page.tsx                  ❌ rehacer (placeholder hoy)
      users/page.tsx                  ✅
      db-setup/page.tsx               ❌ nuevo
  api/
    auth/[...]                        ✅
    cattle/
      route.ts                        ⚠️ RBAC
      [id]/
        route.ts                      ⚠️ bug DELETE
        photo/route.ts                ❌ nuevo
        genealogy/route.ts            ⚠️ verificar
    sheds/route.ts, [id]/route.ts     ⚠️ + audit
    milk/
      route.ts                        ⚠️ RBAC
      compare/route.ts                ❌ nuevo
      history/route.ts                ❌ nuevo
    vaccinations/[...]                ⚠️ certificados a Storage
    reproduction/[...]                ✅
    reports/[...]                     ⚠️ jspdf-autotable, finca_name
    audit/route.ts                    ❌ nuevo
    files/[...]                       ❌ nuevo (signed URLs)
    system/
      bootstrap/route.ts              ❌ nuevo
      diagnose/route.ts               ❌ nuevo
      mode/route.ts                   ❌ nuevo
    dashboard/route.ts                ⚠️ pendings reales

components/
  ui/
    Button.tsx        ⚠️
    Card.tsx          ⚠️
    Badge.tsx         ⚠️
    Modal.tsx         ⚠️
    Table.tsx         ⚠️ reescritura
    EmptyState.tsx    ⚠️
    Toast.tsx         ✅
    Icons.tsx         ⚠️ strokeWidth
    Skeleton.tsx      ❌ nuevo
    Tabs.tsx          ❌ nuevo
    Tooltip.tsx       ❌ nuevo
    Popover.tsx       ❌ nuevo
    ConfirmDialog.tsx ❌ nuevo
    Drawer.tsx        ❌ nuevo
    KpiCard.tsx       ❌ nuevo
    Sheet.tsx         ❌ nuevo
  charts/             ❌ todos nuevos
    MilkChart.tsx
    MilkTrendChart.tsx
    MilkComparisonChart.tsx
    ProductionByShedChart.tsx
    VaccinationCoverageChart.tsx
    KpiSparkline.tsx
  layout/
    AppLayout.tsx              ⚠️ refactor (sidebar + topbar)
    SeedModeBanner.tsx         ❌ nuevo
    OfflineBanner.tsx          ❌ nuevo (PWA)
  cattle/                       ❌ todos nuevos
    CattleHero.tsx
    CattleTabs.tsx
    GenealogyTree.tsx
    HealthTimeline.tsx
    ReproductionTimeline.tsx
  HolaMundo.tsx, AnimatedText.tsx, LandingPage.tsx — borrar (si LandingPage no se usa)

lib/
  dataService.ts        ⚠️ reescritura (Supabase-only, unificado)
  supabase.ts           ✅
  auth.ts               ✅
  withAuth.ts           ⚠️ tipos reales (no any)
  validators.ts         ⚠️ + schemas faltantes
  files.ts              ❌ nuevo (Storage)
  auditService.ts       ⚠️ recordAudit real
  cattleService.ts      ⚠️ usa db.* + uploadPhoto
  shedService.ts        ⚠️ usa db.* + audit
  milkProductionService.ts  ⚠️ compare + history
  vaccinationService.ts     ⚠️ certificados via files.ts
  reproductionService.ts    ✅
  reportsService.ts         ⚠️ jspdf-autotable, finca_name
  genealogyService.ts       ✅
  types.ts                  ⚠️ + tipos de audit, files

supabase/
  migrations/                       ❌ todos nuevos
    20260526000001_init_users.sql
    20260526000002_cattle_sheds.sql
    20260526000003_milk.sql
    20260526000004_vaccinations.sql
    20260526000005_reproduction.sql
    20260526000006_audit_log.sql
    20260526000007_system_config.sql

public/
  manifest.json (o app/manifest.ts)  ❌ nuevo
  icons/ (PWA)                       ❌ nuevo
  sw.js (service worker)             ❌ nuevo

tests/                               ❌ todo nuevo
  auth.test.ts
  validators.test.ts
  genealogy.test.ts (RN-04)
  milk-alerts.test.ts (RN-12)
  audit.test.ts
```

---

## 5. Diseño visual de pantallas clave

### 5.1 Dashboard (admin)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ◌  SIGBOVINO     ⌘K Buscar...           [Notif] [☾] [JC ▾]              │ ← topbar
├──────────┬───────────────────────────────────────────────────────────────┤
│          │ Dashboard                                                     │
│  Inicio  │ Vista general · Lunes 26 may                                  │
│ ► Inicio │                                                                │
│  Animales│ ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  Producc.│ │ Animales │  │ Producc. │  │ Vacunas  │  │ Reporte  │       │
│  Vacunas │ │   142    │  │  847 L   │  │ 12 hoy   │  │ Caída ⚠  │       │
│  Repro.  │ │ ▁▂▃▅▆▇▆▅ │  │ ▃▄▆▇█▇▆▅ │  │ Pend: 4  │  │ -23% en 7│       │
│  Bodegas │ │ +3 sem   │  │ +5.2% mes│  │ Próx 7d  │  │   días   │       │
│  Reportes│ └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
│  ─────── │                                                                │
│  Auditor.│ ┌─────────────────────────────────┐ ┌──────────────────────┐ │
│  Usuarios│ │  Producción últimos 30 días     │ │  Próximas acciones   │ │
│  DB Setup│ │  ╭─╮                            │ │  ───────────────     │ │
│          │ │ ╭╯ ╰─╮       ╭───╮              │ │  ⚠ Vacuna #284 (hoy) │ │
│          │ │╱     ╰──────╯   ╰─────          │ │  ⚠ Parto Lucero (3d) │ │
│          │ │  L/día · target 850             │ │  📝 5 sin leche hoy  │ │
│          │ └─────────────────────────────────┘ │  → Ver todo          │ │
│          │                                     └──────────────────────┘ │
│          │ ┌──────────────────────┐  ┌─────────────────────────────────┐│
│          │ │  Top productoras     │  │  Actividad reciente             ││
│  ─────── │ │  ───────────────     │  │  ───────────────                ││
│ JC Admin │ │  Lucero    32.4 L    │  │  📌 Vacuna · Lucero · vet.maria ││
│  ▾       │ │  Estrella  28.1 L   │  │  📝 Leche · 12 reg · op.juan    ││
│          │ │  ...                 │  │  ➕ Animal · ARETE-1305         ││
└──────────┴─────────────────────────────────────────────────────────────────┘
```

Características:
- 4 KpiCards arriba con sparkline embebido
- 1 chart grande de producción (MilkTrendChart)
- Panel de acciones pendientes (clickeable → drilldown)
- Top productoras + Activity feed
- Densidad alta, ningún espacio desperdiciado, tabular nums

### 5.2 Ficha de animal — Tab Producción

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ←  ARETE-1284  ·  Lucero                          [Editar] [⋯]          │
├──────────────────────────────────────────────────────────────────────────┤
│ [General] [Salud] [Reproducción] ►[Producción]◄ [Genealogía]            │
├──────────────────────────────────────────────────────────────────────────┤
│  Promedio 30d        Pico              Tendencia       Alerta           │
│  28.4 L              34.2 L            ↑ 4.1%          —                │
│  ─────────────       ─────────────     ─────────────   ─────────────    │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐│
│  │  Producción diaria (últimos 90 días)                  [AM][PM][⊕] ││
│  │                                                                    ││
│  │  35 ┤        ╭╮                                                   ││
│  │  30 ┤    ╭───╯╰─╮     ╭──╮                                       ││
│  │  25 ┤────╯      ╰─────╯  ╰─────╮     ╭───────                    ││
│  │  20 ┤                          ╰─────╯                            ││
│  │     └─────────────────────────────────────────────                ││
│  │      mar          abr          may                                 ││
│  └────────────────────────────────────────────────────────────────────┘│
│                                                                          │
│  Últimos 30 registros                                  [Exportar Excel] │
│  ┌────────────────────────────────────────────────────────────────────┐│
│  │  Fecha       │  AM    │  PM    │  Total │ vs prom │ Operario       ││
│  │  ──────────  │ ─────  │ ─────  │ ─────  │ ──────  │ ──────────     ││
│  │  may 26      │ 14.2L  │ 18.3L  │ 32.5L  │ +14%    │ juan.op        ││
│  │  may 25      │ 13.8L  │ 17.9L  │ 31.7L  │ +12%    │ juan.op        ││
│  │  may 24      │  ...                                                 ││
│  └────────────────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────────────┘
```

### 5.3 Auditoría

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Auditoría                                                                │
│ Registro inmutable de cambios                                            │
├──────────────────────────────────────────────────────────────────────────┤
│ Filtros:  [Entidad ▾] [Acción ▾] [Usuario ▾] [Rango fechas ▾] [Buscar]  │
├──────────────────────────────────────────────────────────────────────────┤
│ Cuándo            │ Quién         │ Acción  │ Entidad        │ Detalle ││
│ ─────────────     │ ──────────    │ ──────  │ ──────────     │ ─────── ││
│ may 26 · 09:42    │ jhonatan@     │ UPDATE  │ cattle/1284    │ peso:   ││
│                   │ admin         │         │ "Lucero"       │ 450→465 ││
│ may 26 · 09:30    │ maria@        │ CREATE  │ vaccination    │ ➤ ver   ││
│                   │ veterinario   │         │ /v-2451        │         ││
│ may 26 · 08:15    │ juan@         │ CREATE  │ milk/m-8732    │ ➤ ver   ││
│                   │ operario      │         │                │         ││
│ ...                                                                      ││
│                                                                          │
│                                       [‹ Anterior]  Página 1/47  [Sig ›]│
└──────────────────────────────────────────────────────────────────────────┘
```

Click en una fila abre `Drawer` con el JSON `diff` formateado.

---

## 6. Plan de migración por fases

Orden propuesto (cada fase entrega valor y deja el sistema funcionando):

### Fase 0 — Limpieza y bugs (1-2 días)
- Borrar archivos vestigiales y código muerto
- Arreglar los 3 bugs documentados (login redirect, DELETE cattle, useEffect duplicado)
- Reforzar middleware con JWT verify

### Fase 1 — Migrations y arquitectura (2-3 días)
- `supabase/migrations/*` + tabla `_migrations`
- Tabla `audit_log` + trigger append-only
- Tabla `system_config`
- `lib/dataService.ts` unificado (esqueleto + cattle module primero)
- Eliminar dependencia `@vercel/blob`

### Fase 2 — RBAC + auditoría real (1-2 días)
- Aplicar matriz RBAC en todos los endpoints
- `recordAudit()` real con INSERT a `audit_log`
- `/api/audit?...` con filtros
- Refactor `app/admin/audit/page.tsx` con tabla real

### Fase 3 — Storage + features dominio (2 días)
- `lib/files.ts` con Supabase Storage
- Buckets: `cattle-photos`, `vaccination-certificates`, `documents`
- Endpoint foto animal + UI dropzone
- Migrar certificados vacunación al nuevo bucket
- Dashboard pendings reales
- `/api/milk/compare`, `/api/milk/history`

### Fase 4 — Design system (3-4 días)
- Tokens nuevos en `globals.css`
- Fuentes Geist + Geist Mono
- Refactor 9 componentes ui/ + 8 nuevos
- Skeletons en todas las páginas
- Eliminar alert/confirm/estilos hex inline

### Fase 5 — Layout + páginas faltantes (3-4 días)
- AppLayout con sidebar + topbar redesign
- Páginas: cattle/new, cattle/[id], cattle/[id]/edit
- sheds/new, sheds/[id], milk/history, vaccinations/new
- admin/db-setup

### Fase 6 — Charts (2 días)
- Instalar recharts
- 6 componentes de chart
- Integrar en Dashboard, ficha cattle (tab Producción), milk/history, reports

### Fase 7 — Ficha cinematográfica (2-3 días)
- Hero del animal
- 5 tabs (General, Salud, Reproducción, Producción, Genealogía)
- Árbol genealógico interactivo
- Timelines de salud y reproducción

### Fase 8 — PWA + offline (2 días)
- `manifest.ts`, icons
- Service worker
- IndexedDB para captura offline de leche
- Background Sync + banner pendientes

### Fase 9 — Tests + endurecimiento (1-2 días)
- vitest + 5 tests críticos
- Eliminar `any` (62 ocurrencias)
- Zod en endpoints faltantes
- CI con `npm run test`

**Total estimado: 19-26 días de trabajo focalizado.**

---

## 7. Criterios de éxito

El proyecto está "done" cuando:

- [ ] Auditoría real funcionando: cada CRUD genera fila en `audit_log` con `diff` JSON.
- [ ] `app/admin/audit/page.tsx` muestra el log con filtros y paginación funcional.
- [ ] Foto del animal se sube, persiste en `cattle-photos`, se muestra vía URL firmada en la ficha.
- [ ] Certificados de vacunación viven en `vaccination-certificates` bucket (no en el bucket viejo).
- [ ] RBAC: operario NO puede borrar cattle, veterinario NO puede crear bodegas, todos los endpoints aplican `withRole` según matriz.
- [ ] `lib/dataService.ts` es la única forma en que los servicios hablan con datos.
- [ ] Migrations corren idempotentes desde `/admin/db-setup`.
- [ ] Dashboard muestra pendings reales (no 0).
- [ ] `recharts` instalado y al menos 4 charts en producción visible.
- [ ] Ficha de animal `cattle/[id]` con 5 tabs operativos y árbol genealógico clickeable.
- [ ] App es instalable como PWA (Lighthouse PWA score ≥ 90).
- [ ] Captura de leche funciona offline y sincroniza al volver online.
- [ ] Cero `alert()` o `confirm()` nativos en el código.
- [ ] Cero estilos hex inline en componentes.
- [ ] Cero ocurrencias de `any` en `app/api` y `lib`.
- [ ] `npm run validate && npm run test` pasa en CI.
- [ ] `@vercel/blob` removido de `package.json`.
- [ ] Dependencias muertas borradas (HolaMundo, AnimatedText, dataService vestigial, scripts en raíz, build_output.txt).

---

## 8. Riesgos y decisiones abiertas

- **Migración de datos existentes**: si ya hay registros en `cattle_audit` o en el bucket `sig-bovino-media`, hay que escribir scripts de migración. *Decisión pendiente: ¿borrón y cuenta nueva o migrar?*
- **RLS en Supabase**: este spec asume RLS off para acceso server-side. Si más adelante se quiere acceso anónimo o cliente directo, hay que activar y diseñar policies.
- **Performance del árbol genealógico**: con muchos animales podría ser pesado. Lazy load por generación.
- **Service Worker en Next.js 15**: Next no tiene SW nativo de Workbox. Considerar `next-pwa` (con su limitación en App Router) o setup manual. *Decisión pendiente: librería o vanilla.*
- **Búsqueda global (⌘K)**: el usuario no la pidió explícitamente pero quedaría natural. *Decisión pendiente: incluir como bonus o dejar fuera.*

---

## 9. Próximo paso

Si el usuario aprueba este spec, el siguiente paso es invocar la skill `superpowers:writing-plans` para crear el plan de implementación detallado (con tareas, archivos a tocar por tarea, criterios de aceptación, y orden recomendado para ejecutar en sesiones de subagentes o ejecución incremental).
