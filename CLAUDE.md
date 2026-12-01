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

## Estado: fases 1 a 6 terminadas

| Fase | Qué quedó |
|---|---|
| 1. Base | Esquema multi-tenant con FKs compuestas `(id, florist_id)`, RLS en todo, helpers en el schema `private`, funciones de negocio, storage, seed, proxy por host (path / subdominio / dominio propio), login, panel y superadmin iniciales |
| 2. Panel | Stock del día (+/- optimista con `update_today_stock`), "Copiar stock de ayer", alta rápida de flor con foto, flores, ramos con receta (`save_bouquet`), extras. Todo se archiva, nunca se borra |
| 3. Tienda | Disponibles hoy, "Armá tu ramo" en 3 pasos, carrito en localStorage, checkout **solo con retiro**, franjas con `get_slots()`, página del pedido con datos de transferencia y comprobante (URL firmada) |
| 4. Pedidos | Tablero por estado, detalle con WhatsApp (`wa.me`), pago, comprobante, notas y cancelación. Campanita y contador por Realtime, seguimiento en vivo del cliente (Broadcast `order:<token>`), outbox de emails (`claim_notifications`, `dispatchNotifications` con `after()`, cron `/api/cron/notifications`) |
| 5. Envíos y configuración | `/admin/configuracion` (solo owner): tienda, horarios con horario cortado (`save_opening_hours`), franjas, días cerrados, pedidos y pago, zonas de envío. Checkout con retiro o envío (zona, dirección, referencia, destinatario). Tienda, pedido, panel y emails muestran los datos de entrega |
| 6. Super admin | `/superadmin`: listado con métricas y filtros (`admin_florists`), alta con invitación (`inviteUserByEmail` + `admin_create_florist`), activar/suspender, plan y suscripción. `/admin/configuracion/equipo`: invitar, cambiar rol, reenviar, quitar (`get_team`, límite `max_staff` con el trigger `check_team_limit`). Plantillas de Auth en castellano en `supabase/templates/` |

Verificación al cierre de la fase 6: 137 tests pgTAP en verde, lint, tipos y build limpios, y flujos probados en Chrome headless en tamaño celular.

## Lo que sigue

### Fase 7: Mercado Pago y pulido final

- **Mercado Pago Checkout Pro:** preferencia desde el servidor, webhook que valida y marca `payment_status = 'paid'` (tabla `payments`). El enum `payment_method` ya incluye `mercadopago`; hoy el checkout lo filtra.
- **Pendientes de pulido ya identificados:**
  - **Rate limiting** al crear pedidos (hoy solo hay un honeypot `website`).
  - Un slug inexistente responde **200** con el contenido del 404 y `noindex`, por cómo hace streaming Cache Components.
  - Las imágenes de `media` que se reemplazan quedan huérfanas en Storage.
  - SEO / Open Graph de la tienda; accesibilidad; revisión de performance.
  - Deploy en Vercel + proyecto Supabase remoto (`supabase db push`, **con OK del usuario**).
  - Resend con dominio verificado. El cron en Vercel Hobby es solo diario.
  - En el remoto: cargar las plantillas de `supabase/templates/` en Auth y configurar SMTP propio (el límite por defecto es de 2 emails por hora, y las invitaciones usan Auth).
  - `max_orders_month` del plan todavía no se hace cumplir (solo `max_staff`).
  - Aviso de Next en dev: `generateMetadata` de `/[slug]` lee `params` y bloquea el prefetch de la metadata (Partial Prefetching).
  - Opcional: que el super admin pueda entrar al panel de una florería en "modo soporte".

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
- **Invitaciones:** `src/lib/invitations.ts` (`inviteOrFindUser`, `resendInvite`, `notifyAdded`) usa la secret key; llamarlo solo desde Server Actions que ya validaron permisos. Los helpers que no son acciones no van en archivos `"use server"` (se volverían endpoints públicos): van en módulos con `import "server-only"`.
- **Formularios:** no usar `<form action={...}>` con `useActionState` cuando hay validación: React 19 vacía los campos aunque haya error. Usar `onSubmit={submitWith(action)}` (`src/lib/forms.ts`) o `SettingsForm`.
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
  - Un screenshot de Playwright durante la hidratación inyecta `caret-color: transparent` y produce un aviso de hydration mismatch falso.
- `npm run db:reset` vuelve a dejar el seed limpio al terminar.
