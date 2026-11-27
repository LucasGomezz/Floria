"use client";

import { Check } from "lucide-react";
import { formatARS } from "@/lib/format";
import type { StoreExtra } from "@/lib/store-data";
import { cn } from "@/lib/utils";
import { Stepper } from "./stepper";

export type ExtraSelection = Record<string, number>;

/** Extras para sumar: tocar agrega uno; si se elige, aparece la cantidad. */
export function ExtrasPicker({
  extras,
  value,
  onChange,
}: {
  extras: StoreExtra[];
  value: ExtraSelection;
  onChange: (v: ExtraSelection) => void;
}) {
  function set(id: string, qty: number) {
    const next = { ...value };
    if (qty <= 0) delete next[id];
    else next[id] = qty;
    onChange(next);
  }

  return (
    <ul className="grid gap-2">
      {extras.map((e) => {
        const qty = value[e.id] ?? 0;
        return (
          <li key={e.id}>
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border bg-background p-3 transition-colors",
                qty > 0 && "border-primary bg-primary/5",
              )}
            >
              <button type="button" onClick={() => set(e.id, qty > 0 ? 0 : 1)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-pressed={qty > 0}>
                <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border", qty > 0 && "border-primary bg-primary text-primary-foreground")}>
                  {qty > 0 && <Check className="size-3.5" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{e.name}</span>
                  {e.description && <span className="block truncate text-xs text-muted-foreground">{e.description}</span>}
                </span>
              </button>
              {qty > 0 && e.max > 1 ? (
                <Stepper value={qty} onChange={(v) => set(e.id, v)} max={e.max} label={e.name} size="sm" />
              ) : null}
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">+ {formatARS(e.price)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function selectionToCart(extras: StoreExtra[], sel: ExtraSelection) {
  return extras
    .filter((e) => (sel[e.id] ?? 0) > 0)
    .map((e) => ({ extra_id: e.id, name: e.name, price: e.price, qty: sel[e.id] }));
}
