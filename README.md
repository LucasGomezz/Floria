# Floria

Plataforma SaaS multi-tenant para florerías. Cada florería tiene su tienda pública (`/[slug]`), su panel (`/admin`) y sus datos aislados con Row Level Security. El dueño de la plataforma administra todo desde `/superadmin`.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · Supabase (Postgres, Auth, Storage, Realtime) · Zod · Vercel.

---

## Puesta en marcha (local)

Requisitos: Node 20+, Docker.

```bash
npm install
npm run db:start          # levanta Supabase local (puertos 553xx)
npm run db:reset          # aplica migraciones + seed
cp .env.example .env.local
# completar las claves con la salida de: npx supabase status
npm run dev               # http://localhost:3000
```

| Servicio | URL |
|---|---|
| App | http://localhost:3000 |
| Supabase Studio | http://127.0.0.1:55323 |
| Emails de prueba (Mailpit) | http://127.0.0.1:55324 |
| API de Supabase | http://127.0.0.1:55321 |

> Los puertos son 553xx (no los 543xx por defecto) para convivir con otros proyectos Supabase locales. Se cambian en `supabase/config.jsonc`.

### Usuarios de ejemplo

Contraseña de todos: **`floria1234`**

| Email | Rol | Florería |
|---|---|---|
| `admin@floria.test` | super admin | — |
| `duena@rosasdelsur.test` | owner | Rosas del Sur (`/rosas-del-sur`, con envío) |
| `staff@rosasdelsur.test` | staff | Rosas del Sur |
| `duena@jazmin.test` | owner | Jazmín Florería (`/jazmin`, solo retiro, horario cortado) |
| `duena@lirios.test` | owner | Lirios Blancos (`/lirios-blancos`, **suspendida**) |

El seed carga flores, stock de ayer y de hoy, extras, ramos con receta y 10 pedidos en distintos estados. Los pedidos se crean con las mismas funciones que usa la app, así que el stock queda descontado y repuesto de forma coherente.

### Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run typecheck` | Tipos de rutas + `tsc` |
| `npm run lint` | ESLint |
| `npm run db:reset` | Recrea la base local con migraciones y seed |
| `npm run db:test` | Tests de RLS y de lógica de pedidos (pgTAP) |
| `npm run db:types` | Regenera `src/lib/database.types.ts` |

---

## Variables de entorno

| Variable | Dónde se usa | Descripción |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | cliente y servidor | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | cliente y servidor | Clave pública (`sb_publishable_…`). Respeta RLS |
| `SUPABASE_SECRET_KEY` | **solo servidor** | Clave secreta (`sb_secret_…`). Saltea RLS: solo para invitaciones, URLs firmadas y jobs |
| `NEXT_PUBLIC_APP_NAME` | UI | Nombre de la plataforma (provisorio: Floria) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | proxy | Dominio raíz (`floria.app`). Los subdominios `<slug>.floria.app` ya se resuelven |
| `NEXT_PUBLIC_SITE_URL` | auth | URL base para los links de los emails |
| `RESEND_API_KEY`, `EMAIL_FROM` | servidor | Emails transaccionales con Resend (producción) |
| `MAILPIT_URL` | servidor | Solo desarrollo: los emails van al Mailpit de Supabase local (http://127.0.0.1:55324) |
| `CRON_SECRET` | servidor | Protege `/api/cron/notifications` (reintentos del outbox) |

---

## Arquitectura

```
src/
  proxy.ts                 tenant por host (path / subdominio / dominio propio) + sesión + guards
  app/
    page.tsx               landing de la plataforma
    [slug]/                tienda pública (theming con el color de la florería)
    admin/                 panel de la florería (owner / staff)
    superadmin/            panel de plataforma
    login/, auth/          login con contraseña o magic link, invitaciones, nueva contraseña
  lib/
    supabase/              clientes: server (cookies), client (browser), public (anon sin cookies), admin (secret)
    auth.ts                requireMember / requireOwner / requireSuperAdmin
    tenant.ts              getStorefront (cacheado por tag)
    format.ts              formatARS → "$ 12.500", fechas en es-AR
    theme.ts               variables CSS de marca con contraste automático
supabase/
  migrations/              esquema, RLS, lógica de negocio, storage
  seed.sql                 datos de ejemplo
  tests/                   pgTAP: aislamiento multi-tenant y pedidos/stock
```

### Multi-tenancy y seguridad

- **Todas las tablas de negocio llevan `florist_id`.** Las relaciones usan FKs compuestas `(id, florist_id)`, así un ramo de una florería no puede apuntar a una flor de otra, ni siquiera por error de código.
- **RLS en todas las tablas.** Los helpers `private.is_member()`, `private.is_owner()` e `private.is_super_admin()` viven en un schema no expuesto por la API.
  - El público (anon) solo lee el catálogo de florerías **activas** y el stock de **hoy**.
  - Pedidos, clientes y configuración: solo miembros de esa florería.
  - Staff: stock, catálogo y pedidos. Owner: además configuración, horarios, zonas y equipo.
  - Un owner no puede cambiar su plan, estado ni slug (lo bloquea un trigger).
- **Los pedidos no se escriben directo.** Se crean con `place_order()` y se mueven con `change_order_status()`: funciones de Postgres que validan, recalculan precios en el servidor y bloquean las filas de stock (`FOR UPDATE`) para que dos clientes no compren la misma última flor.
- **Seguimiento sin cuenta:** `get_order_by_token()` devuelve solo ese pedido. El estado en vivo se publica por Realtime Broadcast en el canal `order:<token>`.

### Reglas de stock

- `daily_stock` guarda, por flor y por día, lo cargado, lo disponible y el precio del día.
- **El stock se reserva al crear el pedido** y se repone si se cancela. Lo descontado queda auditado en `stock_movements`.
- Un pedido para otro día consume el stock de **hoy** (lo que hay físicamente en el local).
- "Copiar stock de ayer" (`copy_stock_from_previous()`) trae lo que sobró del último día cargado, sin pisar lo ya cargado hoy.
- Los ramos predefinidos descuentan las flores de su receta (salvo que tengan `track_stock = false`) y se muestran como **Agotado** cuando no alcanzan.

### Panel de la florería (`/admin`)

| Sección | Qué se hace |
|---|---|
| **Hoy** | Resumen del día y flores con stock bajo. Avisa si todavía no se cargó el stock |
| **Stock** | Carga del día desde el celular: `+`/`-` (se agrupan los toques y se mandan juntos), cantidad escrita, precio del día, "Copiar stock de ayer" y alta rápida de flor con foto |
| **Ramos** | Ramos con receta (flores × cantidad), costo en flores, cuántos se pueden armar hoy y switch "Disponible hoy" |
| **Flores** | Catálogo con color, precio base por tallo y foto |
| **Extras** | Envoltorios, tarjetas, cajas y regalos, con stock opcional |

- Los ajustes de stock pasan por `update_today_stock()`, que bloquea la fila: si entra un pedido mientras alguien toca `+`, no se pisan. "Cargadas" se mueve junto con "disponibles", así las reservadas (`cargadas - disponibles`) quedan intactas.
- Los ramos se guardan con `save_bouquet()` (ramo + receta en una sola transacción, con RLS).
- Flores, ramos y extras no se borran: se **archivan**, porque los pedidos y el historial de stock los referencian.
- Las fotos se comprimen en el navegador (WebP, máx. 1400 px) antes de subirse al bucket `media`, en `<florist_id>/<carpeta>/`.

### Tienda pública (`/[slug]`)

| Ruta | Qué hay |
|---|---|
| `/[slug]` | "Disponibles hoy" (los agotados al final, marcados) y acceso a "Armá tu ramo" |
| `/[slug]/arma-tu-ramo` | 3 pasos: flores (con mínimo/máximo y stock en vivo), envoltorio y extras, resumen con vista previa |
| `/[slug]/carrito` | Pedido, día y franja de retiro (`get_slots()`), datos, mensaje de tarjeta y pago |
| `/[slug]/pedido/[token]` | Confirmación y seguimiento: estado, retiro, detalle, datos de transferencia y subida del comprobante |

- El carrito vive en el navegador (por florería, vence a las 12 h). Los precios que muestra son orientativos: `place_order()` recalcula todo con los precios del día.
- `get_slots()` arma las franjas con el horario, los días cerrados, la anticipación mínima y el cupo por franja.
- El comprobante se sube con una URL firmada que genera el servidor tras validar el token: el bucket `payment-receipts` es privado.
- El checkout tiene un honeypot contra bots. **Pendiente para producción:** rate limiting por IP en la creación de pedidos.

### Pedidos y notificaciones

- **Tablero** (`/admin/pedidos`): columnas Nuevos → Confirmados → En preparación → Listos / En camino, y Entregados / Cancelados de las últimas 48 h. En el celular son pestañas. Cada tarjeta tiene el botón del paso siguiente; el detalle permite mover a cualquier estado, cancelar con motivo (repone stock), marcar el pago, ver el comprobante y dejar notas internas.
- **Pedido nuevo en vivo:** el panel escucha `orders` por Realtime (postgres_changes con RLS): suena una campanita, aparece un aviso y se actualiza el contador del menú.
- **Seguimiento en vivo:** cada cambio de estado o de pago se publica por Broadcast en `order:<token>`; la página del cliente se actualiza sola.
- **Emails desacoplados (outbox):** la base solo encola en `notifications` (pedido recibido, confirmado, listo, en camino, cancelado, y aviso a la florería). `dispatchNotifications()` los toma con `claim_notifications()` (sin envíos duplicados), los renderiza y los manda con el proveedor configurado. Corre con `after()` tras cada acción; el cron `/api/cron/notifications` reintenta lo que falló (hasta 5 intentos). Sumar WhatsApp API = otro canal en el despachador.
- **WhatsApp:** botón `wa.me` en el detalle del pedido con un mensaje listo según el estado.
- En Vercel, el cron se configura con `Authorization: Bearer $CRON_SECRET` (el plan Hobby solo permite crons diarios; para cada 5 min usar Pro o un cron externo).

### Configuración (`/admin/configuracion`, solo owner)

| Pestaña | Qué se configura |
|---|---|
| **Tienda** | Nombre, descripción, mensaje de bienvenida, logo, color, dirección, Maps, WhatsApp, email y redes |
| **Horarios** | Horario por día (con horario cortado), duración y cupo de franjas, anticipación, días hacia adelante y días cerrados |
| **Pedidos y pago** | Mínimo y máximo de flores, pedido mínimo, efectivo / transferencia (alias, CBU, titular), instrucciones de retiro |
| **Envíos** | Activar envíos, zonas con precio fijo (pausar en vez de borrar) |
| **Equipo** | Invitar personas (equipo o dueño/a), cambiar el rol, reenviar la invitación y quitar acceso |

- Cada guardado invalida la cache de la tienda (`updateTag(storeTag(slug))`), así los cambios se ven al instante.
- Los horarios se guardan con `save_opening_hours()`, que reemplaza toda la semana en una transacción y rechaza rangos superpuestos.
- Si se pausa la última zona activa, los envíos se apagan solos.

### Envío a domicilio

- En el checkout el cliente elige retiro o envío; con envío elige zona (se suma su costo), dirección, referencia y, si es un regalo, quién lo recibe y su teléfono (`orders.recipient_name`, `recipient_phone`).
- Las franjas y la anticipación son las mismas para retiro y envío.

### Equipo y planes

- `get_team()` devuelve los miembros con su email (`auth.users` no se lee desde la API) y si la invitación sigue pendiente.
- Las memberships se escriben con el cliente del owner: aplican RLS, `keep_one_owner` y el límite del plan.
- **Límite del plan:** `plans.limits.max_staff` cuenta solo personas con rol `staff` (los dueños no cuentan). Lo hace cumplir el trigger `check_team_limit`; la UI lo chequea antes de invitar para no mandar un email de más.
- Nadie puede cambiar su propio rol ni quitarse a sí mismo desde el panel.

### Super admin (`/superadmin`)

- **Listado** con métricas (`admin_florists()`): pedidos y facturación de los últimos 30 días, última actividad, dueño/a e invitación pendiente; filtros por estado.
- **Alta** (`/superadmin/nueva`): nombre, link, prefijo y color (sugeridos a partir del nombre), plan y email del dueño. El servidor invita con `auth.admin.inviteUserByEmail` y crea florería + owner con `admin_create_florist()`. Si la persona ya tenía cuenta, se le suma la florería y recibe un aviso por email.
- **Detalle:** activar / suspender (invalida la cache de la tienda), plan, estado de la suscripción y vencimiento de la prueba, equipo con reenvío de invitaciones.
- `admin_user_id_by_email()` solo la puede ejecutar `service_role`.

### Estados de un pedido

`new` → `confirmed` → `preparing` → `ready` (retiro) / `out_for_delivery` (envío) → `delivered`, más `cancelled` desde cualquier estado abierto. `delivered` y `cancelled` son finales.

---

## Cómo crear una florería nueva

1. Entrar a `/superadmin` como super admin → **Nueva florería**.
2. Completar nombre, link, prefijo, color, plan y email del dueño → **Crear e invitar**.
3. A la persona le llega el email "Te invitaron a Floria": entra por el link, elige su contraseña y queda en `/admin`.
4. Desde **Configuración → Equipo** puede sumar a su gente.

Las plantillas de Auth en castellano están en `supabase/templates/` (`invite.html`, `magic_link.html`) y se cargan desde `supabase/config.jsonc` en local. En el proyecto remoto hay que pegarlas en Authentication → Email Templates. La invitación apunta a
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`.

---

## Deploy (Vercel + Supabase)

1. Crear un proyecto en Supabase y vincularlo: `npx supabase link --project-ref <ref>`.
2. Aplicar las migraciones: `npx supabase db push` (el seed es solo para desarrollo).
3. En Supabase → Authentication → URL Configuration: Site URL = dominio de producción y redirect `https://<dominio>/**`. Desactivar los registros abiertos.
4. En Vercel: importar el repo y cargar las variables de entorno.
5. Para subdominios por florería: agregar `*.floria.app` como dominio en Vercel (requiere DNS wildcard).

---

## Roadmap por fases

- [x] **1. Base:** esquema, RLS, auth, multi-tenancy, seed y tests
- [x] **2. Panel:** stock diario, flores, ramos y extras
- [x] **3. Tienda:** disponibles hoy, armá tu ramo, checkout con retiro
- [x] **4. Pedidos:** kanban, notificaciones (WhatsApp + email) y seguimiento en vivo
- [x] **5. Envíos** a domicilio, zonas y configuración
- [x] **6. Super admin:** alta de florerías, suspensión, planes y equipo
- [ ] **7. Mercado Pago** y pulido final
