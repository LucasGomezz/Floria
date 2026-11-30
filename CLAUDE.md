@AGENTS.md

# Floria: contexto para seguir trabajando

SaaS multi-tenant para florerías ("Floria" y `floria.app` son nombres provisorios, centralizados en `src/lib/config.ts`). Cada florería tiene su tienda pública en `/[slug]`, su panel en `/admin` y sus datos aislados con RLS. El dueño de la plataforma administra desde `/superadmin`.

Stack: Next.js 16 (App Router, Cache Components, Partial Prefetching) · TypeScript · Tailwind 4 · shadcn/ui (estilo base-nova, sobre **Base UI**, no Radix) · Supabase (Postgres, Auth, Storage, Realtime) · Zod 4 · Vercel. El README tiene la arquitectura completa; este archivo es el "dónde estamos y cómo seguir".

## Cómo trabajar con el usuario

- Hablarle en **español rioplatense**. La UI también va en rioplatense y los precios se muestran como `$ 12.500` (`formatARS`).
- **Se construye por fases.** Al cerrar cada una: resumir qué se hizo y cómo probarlo, y **esperar su OK** antes de arrancar la siguiente.
- Git:
  - una rama por fase (`fase-N-nombre`) que sale de la anterior;
  - al aprobarla, commit + `main` fast-forward + push de las dos;
  - remoto `origin` = `git@github-personal:LucasGomezz/Floria.git` (cuenta **personal**, alias SSH `github-personal`). No usar la cuenta de trabajo.
- **Nada contra el Supabase remoto sin su OK.** Todo se desarrolla con Supabase local en Docker.
- Las decisiones de la sección siguiente ya están validadas: no volver a preguntarlas.

## Decisiones confirmadas

1. El stock se **reserva al crear el pedido** (no al confirmarlo) y se repone al cancelar.
2. Un pedido para otro día consume el stock de **hoy** (lo que hay físicamente en el local).
3. Los ramos predefinidos descuentan las flores de su receta, salvo que tengan el switch `track_stock` apagado.
4. Hay un solo `/admin`, con selector de florería guardado en cookie (`floria_florist`).
5. El código de pedido usa el prefijo de cada florería (`RS-0042`); `FL` por defecto.
6. Las franjas horarias tienen duración configurable y cupo opcional por franja.
7. Login con email y contraseña o magic link. Las invitaciones van por magic link y después la persona elige su contraseña.
8. El envío se cobra por **zonas de una lista con precio fijo**, sin geocoding.
9. Precios en pesos enteros; se usa npm.

## Estado: fases 1 a 4 terminadas

| Fase | Qué quedó |
|---|---|
| 1. Base | Esquema multi-tenant con FKs compuestas `(id, florist_id)`, RLS en todo, helpers en el schema `private`, funciones de negocio, storage, seed, proxy por host (path / subdominio / dominio propio), login, panel y superadmin iniciales |
| 2. Panel | Stock del día (+/- optimista con `update_today_stock`), "Copiar stock de ayer", alta rápida de flor con foto, flores, ramos con receta (`save_bouquet`), extras. Todo se archiva, nunca se borra |
| 3. Tienda | Disponibles hoy, "Armá tu ramo" en 3 pasos, carrito en localStorage, checkout **solo con retiro**, franjas con `get_slots()`, página del pedido con datos de transferencia y comprobante (URL firmada) |
| 4. Pedidos | Tablero por estado, detalle con WhatsApp (`wa.me`), pago, comprobante, notas y cancelación. Campanita y contador por Realtime, seguimiento en vivo del cliente (Broadcast `order:<token>`), outbox de emails (`claim_notifications`, `dispatchNotifications` con `after()`, cron `/api/cron/notifications`) |

Verificación al cierre de la fase 4: 102 tests pgTAP en verde, lint, tipos y build limpios, y flujos probados en Chrome headless en tamaño celular.

## Lo que sigue

### Fase 5: envío a domicilio, zonas y configuración

En la base ya existe casi todo:
- `place_order` valida `fulfillment = 'delivery'`, la zona (`delivery.zone_id`) y la dirección (`delivery.address`, `delivery.reference`), y suma `delivery_cost`;
- `change_order_status` usa `out_for_delivery` para los envíos;
- `get_storefront` devuelve `delivery_zones` y `settings.delivery_enabled`.

Falta:
- **Panel → Configuración** (solo owner, `requireOwner`). Hoy **no existe** pantalla de configuración.
  - Datos de la florería: nombre, descripción, logo, color, dirección, link de Maps, WhatsApp, email, redes.
  - Horarios (`opening_hours`, admite horario cortado) y días cerrados (`closures`).
  - Franjas: `slot_minutes`, `slot_capacity`, `min_lead_minutes`, `max_days_ahead`.
  - Mínimo de flores y de pedido.
  - Métodos de pago y datos de transferencia; mensaje de bienvenida; instrucciones de retiro.
  - Zonas de envío (CRUD de `delivery_zones` + switch `delivery_enabled`).
  - Al guardar hay que invalidar la cache de la tienda con `updateTag(storeTag(slug))`: `getStorefront` usa `"use cache"`.
- **Checkout:** elegir retiro o envío; si es envío, zona (con su costo), dirección y referencia. Total con envío. Hoy `checkoutSchema` tiene `fulfillment: z.literal("pickup")`: ampliarlo. Revisar si la anticipación o las franjas cambian para envíos.
- **Página del pedido, emails y detalle del panel:** mostrar la dirección y el costo del envío (las plantillas ya contemplan `delivery`).
- **Tests pgTAP:** pedido con envío, zona inactiva o de otra florería, `delivery_enabled = false`.

### Fase 6: super admin

- **Alta de florería** desde `/superadmin`: nombre, slug, prefijo, color, plan y email del dueño. Crea la florería, invita al dueño con `auth.admin.inviteUserByEmail` (usa `createAdminClient`, solo en el servidor) y crea la membership como owner.
  - Plantilla de invitación: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`. Las rutas `/auth/confirm` y `/auth/nueva-clave` ya existen.
- Listado con métricas, **activar o suspender** (la tienda suspendida ya muestra "No disponible"), cambio de plan y de estado de suscripción.
- **Equipo de la florería** (owner): invitar staff, quitar miembros. El trigger `keep_one_owner` impide quedarse sin owner.

### Fase 7: Mercado Pago y pulido final

- **Mercado Pago Checkout Pro:** preferencia desde el servidor, webhook que valida y marca `payment_status = 'paid'` (tabla `payments`). El enum `payment_method` ya incluye `mercadopago`; hoy el checkout lo filtra.
- **Pendientes de pulido ya identificados:**
  - **Rate limiting** al crear pedidos (hoy solo hay un honeypot `website`).
  - Un slug inexistente responde **200** con el contenido del 404 y `noindex`, por cómo hace streaming Cache Components.
  - Las imágenes de `media` que se reemplazan quedan huérfanas en Storage.
  - SEO / Open Graph de la tienda; accesibilidad; revisión de performance.
  - Deploy en Vercel + proyecto Supabase remoto (`supabase db push`, **con OK del usuario**).
  - Resend con dominio verificado. El cron en Vercel Hobby es solo diario.

## Convenciones y trampas conocidas

- **Next 16 es distinto.** Antes de escribir código, leer la guía en `node_modules/next/dist/docs/`.
  - El middleware ahora es `src/proxy.ts` (exporta `proxy`).
  - `params`, `searchParams` y `cookies()` son async.
  - `PageProps<'/ruta'>` y `LayoutProps` son globales: los genera `npm run typecheck`, que corre `next typegen`.
- **Cache Components:**
  - Los datos de runtime van dentro de `<Suspense>`.
  - **Cada página** envuelve su contenido async en su propio `<Suspense>`: el del layout no cubre la navegación entre páginas hermanas.
  - `createClient()` (en el servidor) hace `await connection()` porque supabase-js usa `Date.now()`.
  - Los datos en vivo de la tienda están en `src/lib/store-data.ts`, también con `connection()`.
- **IDs:** el seed usa UUIDs fijos que no cumplen el RFC (`...-4000-c000-...`). Usar siempre **`z.guid()`**, nunca `z.string().uuid()`.
- **Base de datos:**
  - Las funciones de negocio son `security definer` con `set search_path = ''`.
  - Los errores de negocio se lanzan con `private.fail(code, mensaje)`: errcode `P0001`, mensaje en castellano que se muestra tal cual (`dbErrorMessage` en `src/lib/actions.ts`).
  - Supabase da EXECUTE a `anon` y `authenticated` por defecto: en cada función nueva, `revoke ... from public, anon, authenticated` y después el `grant` explícito.
  - Si una función ya existente cambia, se redefine en una **migración nueva**: las migraciones ya commiteadas no se editan.
- **Server Actions:** validar con Zod, sacar la florería de `requireMember()` (jamás confiar en un `florist_id` que mande el cliente), devolver `ActionState` y llamar `refresh()` después de mutar.
- **UI:** shadcn sobre Base UI. Para un link con estilo de botón, usar `buttonVariants` sobre `<Link>`; los Sheet y Dialog usan la prop `render` (no `asChild`). Mobile-first, con botones táctiles de 40–44 px.
- **Tema:** `--brand` por florería con `brandStyle(color)`; los demás colores derivan con `color-mix`. Títulos con Fraunces (`font-heading`), UI con Geist.

## Poner en marcha en otra máquina

Requisitos: Node 20+, Docker, git con acceso SSH a la cuenta personal de GitHub.

```bash
git clone git@github-personal:LucasGomezz/Floria.git && cd Floria   # o la URL https
npm install
npm run db:start        # Supabase local en puertos 553xx
npm run db:reset        # migraciones + seed
cp .env.example .env.local
npx supabase status     # copiar las claves publishable/secret a .env.local
# completar CRON_SECRET (openssl rand -hex 24); MAILPIT_URL ya viene apuntando a http://127.0.0.1:55324
npm run dev             # http://localhost:3000
```

- Usuarios de prueba (contraseña `floria1234`):
  - `admin@floria.test` (super admin)
  - `duena@rosasdelsur.test` y `staff@rosasdelsur.test`
  - `duena@jazmin.test`
  - `duena@lirios.test` (florería suspendida)
- Tiendas: `/rosas-del-sur` (con envío), `/jazmin` (solo retiro, horario cortado), `/lirios-blancos` (suspendida).
- Paneles locales: Studio en http://127.0.0.1:55323, emails de prueba (Mailpit) en http://127.0.0.1:55324.

## Cómo verificar antes de cerrar una fase

```bash
npm run lint && npm run typecheck && npm run build
npm run db:reset && npm run db:test      # pgTAP en supabase/tests/
npx supabase db lint --local
```

- Agregar tests pgTAP para toda función o regla nueva.
- Probar los flujos en un navegador real (en la sesión anterior se usó `playwright-core` instalado fuera del repo, manejando el Chrome del sistema en headless, en 390×844 y en escritorio).
- Trampas de las pruebas:
  - El botón del overlay de Next en desarrollo tapa la esquina inferior izquierda.
  - Next deja montadas, ocultas, las rutas anteriores: usar locators `:visible`.
- `npm run db:reset` vuelve a dejar el seed limpio al terminar.
