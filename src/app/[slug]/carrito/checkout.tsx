"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, Landmark, Loader2, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/field";
import { BouquetVisual } from "@/components/store/bouquet-visual";
import { Stepper } from "@/components/store/stepper";
import { itemTotal, useCart, type CartItem } from "@/lib/cart";
import { formatARS, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { checkoutSchema } from "@/lib/validation/checkout";
import { zodFieldErrors } from "@/lib/actions";
import { placeOrder } from "./actions";

export type Slot = { date: string; slot_start: string; slot_end: string; available: boolean };
type Method = "cash" | "transfer";

const METHOD_INFO: Record<Method, { label: string; hint: string; icon: typeof Banknote }> = {
  cash: { label: "Efectivo", hint: "Pagás al retirar", icon: Banknote },
  transfer: { label: "Transferencia", hint: "Te mostramos los datos y subís el comprobante", icon: Landmark },
};

export function Checkout({
  slug,
  today,
  slots,
  paymentMethods,
  minOrder,
  pickup,
}: {
  slug: string;
  today: string;
  slots: Slot[];
  paymentMethods: Method[];
  minOrder: number;
  pickup: { address: string | null; instructions: string | null };
}) {
  const router = useRouter();
  const cart = useCart(slug);
  const [pending, startTransition] = useTransition();

  const dates = [...new Set(slots.filter((s) => s.available).map((s) => s.date))];
  const [date, setDate] = useState<string | null>(dates[0] ?? null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cardMessage, setCardMessage] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<Method | null>(paymentMethods.length === 1 ? paymentMethods[0] : null);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const hasCard = cart.items.some((i) => i.extras.some((e) => /tarjeta/i.test(e.name)));
  const belowMin = cart.subtotal < minOrder;
  const daySlots = slots.filter((s) => s.date === date);

  if (!cart.ready) {
    return <div className="mx-auto h-96 w-full max-w-2xl animate-pulse px-4 pt-6"><div className="h-full rounded-2xl bg-muted" /></div>;
  }

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-md flex-1 px-6 py-20 text-center">
        <p className="font-heading text-2xl">Tu pedido está vacío</p>
        <p className="mt-2 text-muted-foreground">Elegí un ramo de los disponibles hoy o armá el tuyo.</p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href={`/${slug}`} className={buttonVariants({ size: "lg" })}>Ver ramos de hoy</Link>
          <Link href={`/${slug}/arma-tu-ramo`} className={buttonVariants({ size: "lg", variant: "ghost" })}>Armá tu ramo</Link>
        </div>
      </main>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const input = {
      customer: { name, phone, email },
      fulfillment: "pickup" as const,
      scheduled_date: slot?.date ?? "",
      slot_start: slot?.slot_start ?? "",
      slot_end: slot?.slot_end ?? "",
      payment_method: method as Method,
      card_message: cardMessage,
      customer_notes: notes,
      website,
      items: cart.items.map((i) =>
        i.kind === "bouquet"
          ? { kind: "bouquet" as const, bouquet_id: i.bouquet_id, qty: i.qty, extras: i.extras.map(({ extra_id, qty }) => ({ extra_id, qty })) }
          : {
              kind: "custom" as const,
              flowers: i.flowers.map(({ flower_id, qty }) => ({ flower_id, qty })),
              extras: i.extras.map(({ extra_id, qty }) => ({ extra_id, qty })),
            },
      ),
    };

    // Misma validación que en el servidor, para marcar los campos sin ida y vuelta.
    const parsed = checkoutSchema.safeParse(input);
    if (!parsed.success) {
      const fe = zodFieldErrors(parsed.error);
      setErrors(fe);
      document.querySelector(`[data-field="${Object.keys(fe)[0]}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setErrors({});

    startTransition(async () => {
      const res = await placeOrder(slug, input);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setServerError(res.error);
        toast.error(res.error);
        return;
      }
      cart.clear();
      router.replace(`/${slug}/pedido/${res.token}`);
    });
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-2xl flex-1 space-y-8 px-4 pt-6 pb-40" noValidate>
      <section className="space-y-3">
        <h1 className="text-3xl">Tu pedido</h1>
        <ul className="divide-y rounded-2xl border bg-background">
          {cart.items.map((item) => (
            <CartLine key={item.key} item={item} onQty={(q) => cart.setQty(item.key, q)} onRemove={() => cart.remove(item.key)} />
          ))}
        </ul>
        <div className="flex gap-2 text-sm">
          <Link href={`/${slug}`} className="text-primary hover:underline">+ Agregar otro ramo</Link>
          <span className="text-muted-foreground">·</span>
          <Link href={`/${slug}/arma-tu-ramo`} className="text-primary hover:underline">Armar uno</Link>
        </div>
      </section>

      <section className="space-y-4" data-field="scheduled_date">
        <div>
          <h2 className="text-2xl">¿Cuándo lo retirás?</h2>
          {pickup.address && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" /> Retiro en {pickup.address}
            </p>
          )}
        </div>
        {dates.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            No hay horarios disponibles en los próximos días. Escribile a la florería para coordinar.
          </p>
        ) : (
          <>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label="Día">
              {dates.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={date === d}
                  onClick={() => {
                    setDate(d);
                    setSlot(null);
                  }}
                  className={cn(
                    "flex min-w-18 shrink-0 flex-col items-center rounded-xl border bg-background px-3 py-2 transition-colors",
                    date === d && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  <span className="text-xs capitalize opacity-80">{dayLabel(d, today).top}</span>
                  <span className="font-semibold">{dayLabel(d, today).bottom}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Horario">
              {daySlots.map((s) => {
                const selected = slot?.date === s.date && slot.slot_start === s.slot_start;
                return (
                  <button
                    key={s.slot_start}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!s.available}
                    onClick={() => setSlot(s)}
                    className={cn(
                      "rounded-xl border bg-background px-3 py-2.5 text-sm tabular-nums transition-colors disabled:opacity-40",
                      selected && "border-primary bg-primary/10 font-medium text-primary",
                    )}
                  >
                    {formatTime(s.slot_start)} a {formatTime(s.slot_end)}
                    {!s.available && <span className="block text-xs">Completo</span>}
                  </button>
                );
              })}
            </div>
            {(errors.scheduled_date || errors.slot_start) && (
              <p className="text-sm text-destructive" role="alert">Elegí día y horario</p>
            )}
            {pickup.instructions && <p className="text-sm text-muted-foreground">{pickup.instructions}</p>}
          </>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Tus datos</h2>
        <div data-field="customer.name">
          <Field label="Nombre y apellido" htmlFor="c-name" error={errors["customer.name"]}>
            <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="h-11" aria-invalid={!!errors["customer.name"]} />
          </Field>
        </div>
        <div data-field="customer.phone">
          <Field label="Celular" htmlFor="c-phone" error={errors["customer.phone"]} hint="Con característica. Te escribimos si hace falta.">
            <Input id="c-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="11 5555 1234" className="h-11" aria-invalid={!!errors["customer.phone"]} />
          </Field>
        </div>
        <div data-field="customer.email">
          <Field label="Email (opcional)" htmlFor="c-email" error={errors["customer.email"]} hint="Para avisarte cuando cambie el estado del pedido.">
            <Input id="c-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-11" aria-invalid={!!errors["customer.email"]} />
          </Field>
        </div>
        {/* Honeypot: oculto para personas */}
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      </section>

      <section className="space-y-4">
        <Field
          label={hasCard ? "Mensaje para la tarjeta" : "Mensaje para la tarjeta (opcional)"}
          htmlFor="c-card"
          error={errors.card_message}
          hint={hasCard ? "Lo escribimos a mano en la tarjeta." : "Si sumaste una tarjeta, escribí acá el mensaje."}
        >
          <Textarea id="c-card" value={cardMessage} onChange={(e) => setCardMessage(e.target.value)} rows={3} maxLength={300} placeholder="¡Feliz cumple, ma! Te quiero mucho." />
        </Field>
        <Field label="Aclaraciones (opcional)" htmlFor="c-notes" error={errors.customer_notes}>
          <Textarea id="c-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} />
        </Field>
      </section>

      <section className="space-y-3" data-field="payment_method">
        <h2 className="text-2xl">¿Cómo pagás?</h2>
        <div className="grid gap-2" role="radiogroup" aria-label="Método de pago">
          {paymentMethods.map((m) => {
            const info = METHOD_INFO[m];
            const Icon = info.icon;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border bg-background p-4 text-left transition-colors",
                  method === m && "border-primary bg-primary/5",
                )}
              >
                <Icon className={cn("size-5", method === m ? "text-primary" : "text-muted-foreground")} />
                <span className="flex-1">
                  <span className="block font-medium">{info.label}</span>
                  <span className="block text-xs text-muted-foreground">{info.hint}</span>
                </span>
                <span className={cn("flex size-5 items-center justify-center rounded-full border", method === m && "border-primary")}>
                  {method === m && <span className="size-2.5 rounded-full bg-primary" />}
                </span>
              </button>
            );
          })}
        </div>
        {errors.payment_method && <p className="text-sm text-destructive" role="alert">{errors.payment_method}</p>}
      </section>

      {serverError && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive" role="alert">
          {serverError}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold tabular-nums">{formatARS(cart.subtotal)}</p>
            <p className={cn("text-xs", belowMin ? "text-primary" : "text-muted-foreground")}>
              {belowMin ? `El pedido mínimo es de ${formatARS(minOrder)}` : "Retiro sin cargo"}
            </p>
          </div>
          <Button type="submit" size="lg" className="h-12 px-6 text-base" disabled={pending || belowMin || dates.length === 0}>
            {pending && <Loader2 className="animate-spin" />} Confirmar pedido
          </Button>
        </div>
      </div>
    </form>
  );
}

function CartLine({ item, onQty, onRemove }: { item: CartItem; onQty: (q: number) => void; onRemove: () => void }) {
  const isBouquet = item.kind === "bouquet";
  const colors = isBouquet ? item.colors : item.flowers.map((f) => f.color_hex);
  const title = isBouquet ? item.name : "Ramo personalizado";
  const detail = isBouquet
    ? item.extras.map((e) => `${e.qty > 1 ? `${e.qty} ` : ""}${e.name}`).join(", ")
    : [
        item.flowers.map((f) => `${f.qty} ${f.name.toLowerCase()}${f.color_name ? ` ${f.color_name}` : ""}`).join(", "),
        ...item.extras.map((e) => e.name),
      ].join(" · ");

  return (
    <li className="flex gap-3 p-3">
      <BouquetVisual photoUrl={isBouquet ? item.photo_url : null} colors={colors} sizes="64px" className="size-16 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {detail && <p className="line-clamp-2 text-xs text-muted-foreground">{detail}</p>}
        <div className="mt-2 flex items-center justify-between gap-2">
          {isBouquet ? (
            <Stepper value={item.qty} onChange={onQty} min={1} max={20} label={title} size="sm" />
          ) : (
            <span />
          )}
          <span className="font-medium tabular-nums">{formatARS(itemTotal(item))}</span>
        </div>
      </div>
      <button type="button" onClick={onRemove} className="self-start rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label={`Quitar ${title}`}>
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}

function dayLabel(iso: string, today: string): { top: string; bottom: string } {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const diff = Math.round((date.getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86_400_000);
  const weekday = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(date).replace(".", "");
  return {
    top: diff === 0 ? "Hoy" : diff === 1 ? "Mañana" : weekday,
    bottom: `${d}/${m}`,
  };
}
