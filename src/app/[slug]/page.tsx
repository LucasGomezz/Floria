import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, MapPin, MessageCircle, Truck } from "lucide-react";
import { StoreSkeleton } from "@/components/skeletons";
import { BouquetGrid } from "@/components/store/bouquet-grid";
import { CartBar } from "@/components/store/cart-bar";
import { formatARS, formatTime, WEEKDAYS } from "@/lib/format";
import { getBouquetsToday, getExtras, getFlowersToday } from "@/lib/store-data";
import { getStorefront, isActiveStorefront, type DeliveryZone, type OpeningHour } from "@/lib/tenant";

export default function StoreHome(props: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <StoreHomeContent {...props} />
    </Suspense>
  );
}

async function StoreHomeContent({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store || !isActiveStorefront(store)) notFound();

  const [bouquets, flowers, extras] = await Promise.all([
    getBouquetsToday(store.id),
    getFlowersToday(store.id),
    getExtras(store.id),
  ]);
  // Primero los disponibles; los agotados quedan al final.
  const sorted = [...bouquets].sort((a, b) => Number(b.available) - Number(a.available));
  const canBuild = flowers.length > 0;
  const minPrice = flowers.length ? Math.min(...flowers.map((f) => f.price)) : 0;

  const whatsappUrl = store.whatsapp
    ? `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(`¡Hola ${store.name}! Les escribo desde la tienda online.`)}`
    : null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-32">
      <header className="flex flex-col items-center gap-4 pt-12 pb-10 text-center">
        <div className="flex size-20 items-center justify-center rounded-full bg-primary font-heading text-4xl text-primary-foreground shadow-sm">
          {store.name.charAt(0)}
        </div>
        <h1 className="text-4xl sm:text-5xl">{store.name}</h1>
        {store.settings.welcome_message && (
          <p className="max-w-md text-lg text-muted-foreground">{store.settings.welcome_message}</p>
        )}
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {store.address && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" /> {store.address}{store.city ? `, ${store.city}` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" /> {summarizeHours(store.opening_hours, store.today)}
          </span>
          {store.settings.delivery_enabled && store.delivery_zones.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Truck className="size-4" /> {deliverySummary(store.delivery_zones)}
            </span>
          )}
        </div>
      </header>

      {canBuild && (
        <Link
          href={`/${slug}/arma-tu-ramo`}
          className="group mb-12 flex items-center justify-between gap-4 overflow-hidden rounded-3xl bg-secondary p-6 transition-shadow hover:shadow-md sm:p-8"
        >
          <div>
            <p className="font-heading text-2xl sm:text-3xl">Armá tu ramo</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Elegí flor por flor entre {flowers.length} variedades de hoy · desde {formatARS(minPrice)} el tallo
            </p>
          </div>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-1">
            <ArrowRight className="size-5" />
          </span>
        </Link>
      )}

      <section className="space-y-5">
        <h2 className="text-2xl">Disponibles hoy</h2>
        {sorted.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
            Hoy no hay ramos armados.{canBuild ? " ¡Armá el tuyo!" : ""}
          </p>
        ) : (
          <BouquetGrid slug={slug} bouquets={sorted} extras={extras} />
        )}
      </section>

      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed right-5 bottom-24 z-20 inline-flex size-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg"
          aria-label="Escribinos por WhatsApp"
        >
          <MessageCircle className="size-6" />
        </a>
      )}
      <CartBar slug={slug} />
    </main>
  );
}

/** Horario de hoy según el día de la florería (no el del servidor). */
function summarizeHours(hours: OpeningHour[], todayIso: string): string {
  if (hours.length === 0) return "Consultá horarios";
  const today = new Date(`${todayIso}T12:00:00Z`).getUTCDay();
  const todays = hours.filter((h) => h.weekday === today);
  if (todays.length === 0) return `Hoy ${WEEKDAYS[today].toLowerCase()} cerrado`;
  return "Hoy " + todays.map((h) => `${formatTime(h.opens_at)} a ${formatTime(h.closes_at)}`).join(" y ");
}

/** "Envíos a Palermo · desde $ 2.500" o "Envíos a 3 zonas · desde $ 2.500" */
function deliverySummary(zones: DeliveryZone[]): string {
  // Los nombres de zona suelen traer comas ("Belgrano, Colegiales y Núñez"): no se enumeran.
  const where = zones.length === 1 ? zones[0].name : `${zones.length} zonas`;
  const min = Math.min(...zones.map((z) => z.cost));
  return `Envíos a ${where} · ${min === 0 ? "gratis" : `desde ${formatARS(min)}`}`;
}
