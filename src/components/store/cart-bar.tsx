"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatARS } from "@/lib/format";

/** Barra flotante "Ver pedido" (solo si hay algo en el carrito). */
export function CartBar({ slug }: { slug: string }) {
  const { count, subtotal } = useCart(slug);
  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Link
        href={`/${slug}/carrito`}
        className="mx-auto flex h-14 max-w-md items-center justify-between gap-3 rounded-full bg-primary px-6 text-primary-foreground shadow-lg transition-transform active:scale-[0.98]"
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <ShoppingBag className="size-5" /> Ver pedido
          <span className="rounded-full bg-primary-foreground/20 px-2 text-sm tabular-nums">{count}</span>
        </span>
        <span className="font-semibold tabular-nums">{formatARS(subtotal)}</span>
      </Link>
    </div>
  );
}

/** Ícono del carrito con contador, para el encabezado de las subpáginas. */
export function CartButton({ slug }: { slug: string }) {
  const { count } = useCart(slug);
  return (
    <Link href={`/${slug}/carrito`} className="relative rounded-full p-2.5 hover:bg-muted" aria-label={`Ver pedido (${count})`}>
      <ShoppingBag className="size-5" />
      {count > 0 && (
        <span className="absolute top-0.5 right-0.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
