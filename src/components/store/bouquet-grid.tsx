"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { formatARS } from "@/lib/format";
import type { StoreBouquet, StoreExtra } from "@/lib/store-data";
import { BouquetVisual } from "./bouquet-visual";
import { ExtrasPicker, selectionToCart, type ExtraSelection } from "./extras-picker";
import { Stepper } from "./stepper";

/** "Disponibles hoy": tocar un ramo abre la hoja para elegir cantidad y extras. */
export function BouquetGrid({ slug, bouquets, extras }: { slug: string; bouquets: StoreBouquet[]; extras: StoreExtra[] }) {
  const [selected, setSelected] = useState<StoreBouquet | null>(null);
  // A un ramo armado no se le agrega envoltorio: ya viene envuelto.
  const addOns = extras.filter((e) => e.category !== "wrapping");

  return (
    <>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        {bouquets.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              disabled={!b.available}
              onClick={() => setSelected(b)}
              className="group w-full text-left disabled:cursor-not-allowed"
            >
              <BouquetVisual
                photoUrl={b.photo_url}
                colors={b.recipe.map((r) => r.color_hex)}
                sizes="(min-width: 640px) 33vw, 50vw"
                className="aspect-[4/5] rounded-2xl transition-transform group-enabled:group-hover:scale-[1.01]"
              >
                {!b.available && (
                  <span className="absolute inset-0 flex items-start bg-background/40 p-3">
                    <span className="rounded-full bg-background/95 px-2.5 py-1 text-xs font-medium">Agotado por hoy</span>
                  </span>
                )}
              </BouquetVisual>
              <h3 className="mt-3 font-sans text-base leading-snug font-medium">{b.name}</h3>
              <p className={b.available ? "text-sm text-muted-foreground" : "text-sm text-muted-foreground line-through"}>
                {formatARS(b.price)}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <AddBouquetSheet
        key={selected?.id ?? "none"}
        slug={slug}
        bouquet={selected}
        extras={addOns}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

function AddBouquetSheet({
  slug,
  bouquet,
  extras,
  onClose,
}: {
  slug: string;
  bouquet: StoreBouquet | null;
  extras: StoreExtra[];
  onClose: () => void;
}) {
  const router = useRouter();
  const cart = useCart(slug);
  const [qty, setQty] = useState(1);
  const [sel, setSel] = useState<ExtraSelection>({});

  if (!bouquet) return <Sheet open={false} />;

  const chosen = selectionToCart(extras, sel);
  const unit = bouquet.price + chosen.reduce((s, e) => s + e.price * e.qty, 0);
  // Lo que ya está en el carrito de este ramo también cuenta contra el stock.
  const inCart = cart.items.reduce((s, i) => s + (i.kind === "bouquet" && i.bouquet_id === bouquet.id ? i.qty : 0), 0);
  const max = Math.max(0, bouquet.max_qty - inCart);

  function add(goToCart: boolean) {
    if (!bouquet) return;
    cart.add({
      kind: "bouquet",
      bouquet_id: bouquet.id,
      name: bouquet.name,
      price: bouquet.price,
      qty: Math.min(qty, max),
      photo_url: bouquet.photo_url,
      colors: bouquet.recipe.map((r) => r.color_hex).filter(Boolean) as string[],
      extras: chosen,
    });
    onClose();
    if (goToCart) router.push(`/${slug}/carrito`);
    else toast.success(`${bouquet.name} agregado`);
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-3xl sm:bottom-4 sm:rounded-3xl">
        <BouquetVisual
          photoUrl={bouquet.photo_url}
          colors={bouquet.recipe.map((r) => r.color_hex)}
          sizes="512px"
          className="mx-4 mt-4 aspect-[4/3] rounded-2xl"
        />
        <SheetHeader className="pb-0">
          <SheetTitle className="text-2xl">{bouquet.name}</SheetTitle>
          <SheetDescription>
            {bouquet.description ?? bouquet.recipe.map((r) => `${r.qty} ${r.name.toLowerCase()}${r.color_name ? ` ${r.color_name}` : ""}`).join(", ")}
          </SheetDescription>
          <p className="pt-1 text-lg font-semibold tabular-nums">{formatARS(bouquet.price)}</p>
        </SheetHeader>

        <div className="space-y-5 px-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Cantidad</span>
            {max > 0 ? (
              <Stepper value={Math.min(qty, max)} onChange={setQty} min={1} max={max} label="ramos" />
            ) : (
              <span className="text-sm text-muted-foreground">Ya tenés todos los disponibles en tu pedido</span>
            )}
          </div>
          {extras.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">¿Le sumás algo?</p>
              <ExtrasPicker extras={extras} value={sel} onChange={setSel} />
            </div>
          )}
        </div>

        <SheetFooter className="gap-2">
          <Button size="lg" className="h-12 text-base" disabled={max === 0} onClick={() => add(true)}>
            Agregar y ver pedido · {formatARS(unit * Math.min(qty, Math.max(max, 1)))}
          </Button>
          <Button size="lg" variant="ghost" disabled={max === 0} onClick={() => add(false)}>
            Agregar y seguir mirando
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
