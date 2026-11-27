"use client";

import { useSyncExternalStore } from "react";

/**
 * Carrito de la tienda, guardado en localStorage por florería. Los precios acá
 * son solo para mostrar: el total real lo calcula place_order() en la base.
 */
export type CartExtra = { extra_id: string; name: string; price: number; qty: number };
export type CartFlower = {
  flower_id: string;
  name: string;
  color_name: string | null;
  color_hex: string | null;
  price: number;
  qty: number;
};
export type CartItem =
  | {
      key: string;
      kind: "bouquet";
      bouquet_id: string;
      name: string;
      price: number;
      qty: number;
      photo_url: string | null;
      colors: string[];
      extras: CartExtra[];
    }
  | { key: string; kind: "custom"; flowers: CartFlower[]; extras: CartExtra[] };

/** Ítem sin key (Omit distributivo sobre la unión). */
export type NewCartItem = CartItem extends infer T ? (T extends CartItem ? Omit<T, "key"> : never) : never;

type Saved = { savedAt: number; items: CartItem[] };

/** El stock y los precios son del día: un carrito viejo no sirve. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; items: CartItem[] }>();

const storageKey = (slug: string) => `floria:cart:${slug}`;

function read(slug: string): CartItem[] {
  const raw = localStorage.getItem(storageKey(slug));
  const cached = cache.get(slug);
  if (cached && cached.raw === raw) return cached.items;
  let items = EMPTY;
  try {
    const saved = raw ? (JSON.parse(raw) as Saved) : null;
    if (saved && Date.now() - saved.savedAt < MAX_AGE_MS && Array.isArray(saved.items)) items = saved.items;
  } catch {
    items = EMPTY;
  }
  cache.set(slug, { raw, items });
  return items;
}

function write(slug: string, items: CartItem[]) {
  if (items.length === 0) localStorage.removeItem(storageKey(slug));
  else localStorage.setItem(storageKey(slug), JSON.stringify({ savedAt: Date.now(), items } satisfies Saved));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function itemUnitPrice(item: CartItem): number {
  const extras = item.extras.reduce((s, e) => s + e.price * e.qty, 0);
  if (item.kind === "bouquet") return item.price + extras;
  return item.flowers.reduce((s, f) => s + f.price * f.qty, 0) + extras;
}

export function itemTotal(item: CartItem): number {
  return itemUnitPrice(item) * (item.kind === "bouquet" ? item.qty : 1);
}

const noopSubscribe = () => () => {};

export function useCart(slug: string) {
  const items = useSyncExternalStore(subscribe, () => read(slug), () => EMPTY);
  // false en el servidor y en la hidratación: evita mostrar "vacío" un instante.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  return {
    items,
    ready,
    count: items.reduce((s, i) => s + (i.kind === "bouquet" ? i.qty : 1), 0),
    subtotal: items.reduce((s, i) => s + itemTotal(i), 0),
    add(item: NewCartItem) {
      write(slug, [...read(slug), { ...item, key: crypto.randomUUID() } as CartItem]);
    },
    setQty(key: string, qty: number) {
      write(
        slug,
        read(slug).flatMap((i) => (i.key !== key ? [i] : qty <= 0 ? [] : i.kind === "bouquet" ? [{ ...i, qty }] : [i])),
      );
    },
    remove(key: string) {
      write(slug, read(slug).filter((i) => i.key !== key));
    },
    clear() {
      write(slug, []);
    },
  };
}
