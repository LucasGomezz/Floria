"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BouquetPreview } from "@/components/store/bouquet-preview";
import { ExtrasPicker, selectionToCart, type ExtraSelection } from "@/components/store/extras-picker";
import { Stepper } from "@/components/store/stepper";
import { useCart } from "@/lib/cart";
import { formatARS } from "@/lib/format";
import type { StoreExtra, StoreFlower } from "@/lib/store-data";
import { cn } from "@/lib/utils";

const STEPS = ["Flores", "Envoltorio y extras", "Tu ramo"] as const;

export function Builder({
  slug,
  flowers,
  extras,
  minFlowers,
  maxFlowers,
}: {
  slug: string;
  flowers: StoreFlower[];
  extras: StoreExtra[];
  minFlowers: number;
  maxFlowers: number;
}) {
  const router = useRouter();
  const cart = useCart(slug);
  const [step, setStep] = useState(0);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [wrapping, setWrapping] = useState<string | null>(null);
  const [sel, setSel] = useState<ExtraSelection>({});

  const wrappings = extras.filter((e) => e.category === "wrapping");
  const addOns = extras.filter((e) => e.category !== "wrapping");

  // Flores que ya están en otros ramos del carrito: también descuentan del stock.
  const reserved: Record<string, number> = {};
  for (const item of cart.items) {
    if (item.kind === "custom") for (const f of item.flowers) reserved[f.flower_id] = (reserved[f.flower_id] ?? 0) + f.qty;
  }

  const chosen = flowers.filter((f) => (qty[f.id] ?? 0) > 0);
  const stems = chosen.reduce((s, f) => s + qty[f.id], 0);
  const flowersTotal = chosen.reduce((s, f) => s + f.price * qty[f.id], 0);
  const extrasSel = { ...sel, ...(wrapping ? { [wrapping]: 1 } : {}) };
  const extrasCart = selectionToCart(extras, extrasSel);
  const total = flowersTotal + extrasCart.reduce((s, e) => s + e.price * e.qty, 0);
  const remaining = maxFlowers - stems;
  const enough = stems >= minFlowers;

  function go(next: number) {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addToCart() {
    cart.add({
      kind: "custom",
      flowers: chosen.map((f) => ({
        flower_id: f.id,
        name: f.name,
        color_name: f.color_name,
        color_hex: f.color_hex,
        price: f.price,
        qty: qty[f.id],
      })),
      extras: extrasCart,
    });
    router.push(`/${slug}/carrito`);
  }

  if (flowers.length === 0) {
    return (
      <main className="mx-auto max-w-md px-6 py-20 text-center">
        <p className="font-heading text-2xl">Hoy no quedan flores sueltas</p>
        <p className="mt-2 text-muted-foreground">Mirá los ramos disponibles o volvé mañana.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-36">
      <ol className="mb-6 flex items-center gap-2 text-xs sm:text-sm" aria-label="Pasos">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => (i < step || (i > step && enough) ? go(i) : undefined)}
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap",
                i === step ? "font-medium text-foreground" : "text-muted-foreground",
              )}
              aria-current={i === step ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border text-xs",
                  i < step && "border-primary bg-primary text-primary-foreground",
                  i === step && "border-primary text-primary",
                )}
              >
                {i < step ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={i === step ? "" : "hidden sm:inline"}>{label}</span>
            </button>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-4">
          <div>
            <h1 className="text-3xl">Elegí tus flores</h1>
            <p className="text-sm text-muted-foreground">
              Entre {minFlowers} y {maxFlowers} flores. Precios por tallo, de hoy.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {flowers.map((f) => {
              const n = qty[f.id] ?? 0;
              const left = f.available - (reserved[f.id] ?? 0);
              const max = Math.max(0, Math.min(left, n + remaining));
              return (
                <li
                  key={f.id}
                  className={cn("overflow-hidden rounded-2xl border bg-background transition-colors", n > 0 && "border-primary ring-1 ring-primary")}
                >
                  <button
                    type="button"
                    className="relative block aspect-[4/3] w-full disabled:opacity-50"
                    style={{ backgroundColor: f.color_hex ?? "var(--secondary)" }}
                    onClick={() => n < max && setQty({ ...qty, [f.id]: n + 1 })}
                    disabled={left <= 0}
                    aria-label={`Sumar una ${f.name} ${f.color_name ?? ""}`.trim()}
                  >
                    {f.photo_url && <Image src={f.photo_url} alt="" fill sizes="(min-width: 640px) 33vw, 50vw" className="object-cover" />}
                    {n > 0 && (
                      <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow">
                        {n}
                      </span>
                    )}
                  </button>
                  <div className="space-y-2 p-3">
                    <div>
                      <p className="truncate text-sm font-medium">
                        {f.name} <span className="font-normal text-muted-foreground">{f.color_name}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatARS(f.price)} c/u{left <= 5 && left > 0 ? ` · quedan ${left}` : ""}
                        {left <= 0 ? " · agotada" : ""}
                      </p>
                    </div>
                    <Stepper value={n} onChange={(v) => setQty({ ...qty, [f.id]: v })} max={max} label={`${f.name} ${f.color_name ?? ""}`.trim()} size="sm" />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-8">
          <div>
            <h1 className="text-3xl">Envoltorio y extras</h1>
            <p className="text-sm text-muted-foreground">Opcional. Podés sumar una tarjeta: el mensaje lo escribís al final.</p>
          </div>
          {wrappings.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-sans text-base font-medium">Envoltorio</h2>
              <div className="grid gap-2" role="radiogroup" aria-label="Envoltorio">
                {[{ id: null, name: "Sin envoltorio", price: 0, description: "Lo armamos con papel simple" }, ...wrappings].map((w) => (
                  <button
                    key={w.id ?? "none"}
                    type="button"
                    role="radio"
                    aria-checked={wrapping === w.id}
                    onClick={() => setWrapping(w.id)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border bg-background p-3 text-left transition-colors",
                      wrapping === w.id && "border-primary bg-primary/5",
                    )}
                  >
                    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", wrapping === w.id && "border-primary")}>
                      {wrapping === w.id && <span className="size-2.5 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{w.name}</span>
                      {w.description && <span className="block truncate text-xs text-muted-foreground">{w.description}</span>}
                    </span>
                    <span className="text-sm tabular-nums text-muted-foreground">{w.price ? `+ ${formatARS(w.price)}` : ""}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {addOns.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-sans text-base font-medium">Sumale algo</h2>
              <ExtrasPicker extras={addOns} value={sel} onChange={setSel} />
            </div>
          )}
          {extras.length === 0 && <p className="text-muted-foreground">Esta florería no tiene extras cargados.</p>}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-6">
          <h1 className="text-3xl">Tu ramo</h1>
          <div className="rounded-3xl bg-secondary/60 py-6">
            <BouquetPreview stems={chosen.map((f) => ({ color: f.color_hex, qty: qty[f.id] }))} />
          </div>
          <dl className="divide-y rounded-2xl border bg-background text-sm">
            {chosen.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 p-3">
                <dt className="flex items-center gap-2">
                  <span className="size-3 rounded-full border" style={{ backgroundColor: f.color_hex ?? "#ccc" }} />
                  {qty[f.id]} × {f.name} {f.color_name}
                </dt>
                <dd className="tabular-nums">{formatARS(f.price * qty[f.id])}</dd>
              </div>
            ))}
            {extrasCart.map((e) => (
              <div key={e.extra_id} className="flex justify-between gap-3 p-3">
                <dt>{e.qty > 1 ? `${e.qty} × ` : ""}{e.name}</dt>
                <dd className="tabular-nums">{formatARS(e.price * e.qty)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 p-3 text-base font-semibold">
              <dt>Total del ramo</dt>
              <dd className="tabular-nums">{formatARS(total)}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* Barra inferior con el precio en vivo */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold tabular-nums">{formatARS(total)}</p>
            <p className={cn("text-xs", !enough && stems > 0 ? "text-primary" : "text-muted-foreground")}>
              {stems === 0
                ? `Elegí al menos ${minFlowers} flores`
                : !enough
                  ? `${stems} ${stems === 1 ? "flor" : "flores"} · faltan ${minFlowers - stems}`
                  : remaining === 0
                    ? `${stems} flores · llegaste al máximo`
                    : `${stems} flores`}
            </p>
          </div>
          {step > 0 && (
            <Button variant="ghost" size="lg" onClick={() => go(step - 1)}>
              Atrás
            </Button>
          )}
          {step < 2 ? (
            <Button size="lg" className="h-12 px-6 text-base" disabled={!enough} onClick={() => go(step + 1)}>
              Siguiente
            </Button>
          ) : (
            <Button size="lg" className="h-12 px-6 text-base" disabled={!enough} onClick={addToCart}>
              Agregar al pedido
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
