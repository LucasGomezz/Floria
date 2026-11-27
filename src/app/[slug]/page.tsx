import { notFound } from "next/navigation";
import { Clock, MapPin, MessageCircle } from "lucide-react";
import { formatARS, formatTime, WEEKDAYS } from "@/lib/format";
import { createPublicClient } from "@/lib/supabase/public";
import { getStorefront, isActiveStorefront, type OpeningHour } from "@/lib/tenant";

export default async function StoreHome({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store || !isActiveStorefront(store)) notFound();

  const supabase = createPublicClient();
  const [{ data: bouquets }, { data: stock }] = await Promise.all([
    supabase.rpc("get_bouquets_today", { p_florist_id: store.id }),
    supabase
      .from("daily_stock")
      .select("qty_available, price, flower:flowers!inner(id, name, color_name, color_hex)")
      .eq("florist_id", store.id)
      .gt("qty_available", 0),
  ]);

  const whatsappUrl = store.whatsapp
    ? `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(`¡Hola ${store.name}! Les escribo desde la tienda online.`)}`
    : null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
      <header className="flex flex-col items-center gap-4 py-12 text-center">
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
        </div>
      </header>

      <section className="space-y-5">
        <h2 className="text-2xl">Disponibles hoy</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {(bouquets ?? []).filter((b) => b.enabled_today).map((b) => {
            const recipe = b.recipe as { color_hex: string | null; name: string }[];
            return (
              <article key={b.id} className={b.available ? "" : "opacity-60"}>
                <div
                  className="relative flex aspect-[4/5] items-end overflow-hidden rounded-2xl bg-secondary p-3"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${recipe[0]?.color_hex ?? "var(--accent)"}55, transparent 60%),
                                 radial-gradient(circle at 70% 60%, ${recipe[1]?.color_hex ?? recipe[0]?.color_hex ?? "var(--secondary)"}66, transparent 55%),
                                 var(--secondary)`,
                  }}
                >
                  {!b.available && (
                    <span className="absolute top-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium">Agotado</span>
                  )}
                </div>
                <h3 className="mt-3 font-sans text-base font-medium">{b.name}</h3>
                <p className="text-sm text-muted-foreground">{formatARS(b.price)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-14 space-y-5">
        <h2 className="text-2xl">Flores de hoy</h2>
        <div className="flex flex-wrap gap-2">
          {(stock ?? []).map((s) => (
            <span key={s.flower.id} className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm">
              <span className="size-3 rounded-full ring-1 ring-black/10" style={{ background: s.flower.color_hex ?? "#ccc" }} />
              {s.flower.name} {s.flower.color_name}
              <span className="text-muted-foreground">{formatARS(s.price)}</span>
            </span>
          ))}
        </div>
      </section>

      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed right-5 bottom-5 inline-flex h-14 items-center gap-2 rounded-full bg-[#25d366] px-5 font-medium text-white shadow-lg"
        >
          <MessageCircle className="size-5" /> WhatsApp
        </a>
      )}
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
