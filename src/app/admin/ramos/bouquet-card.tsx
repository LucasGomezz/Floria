"use client";

import { useOptimistic, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { formatARS } from "@/lib/format";
import { setBouquetEnabledToday } from "./actions";

export type BouquetSummary = {
  id: string;
  name: string;
  photo_url: string | null;
  price: number;
  enabled_today: boolean;
  available: boolean;
  max_qty: number;
  recipe: { flower_id: string; name: string; qty: number; color_name: string | null; color_hex: string | null }[];
};

export function BouquetCard({ bouquet: b }: { bouquet: BouquetSummary }) {
  const [enabled, setEnabled] = useOptimistic(b.enabled_today);
  const [, startTransition] = useTransition();

  function toggle(next: boolean) {
    startTransition(async () => {
      setEnabled(next);
      const res = await setBouquetEnabledToday(b.id, next);
      if (res && !res.ok) toast.error(res.error);
    });
  }

  // Sin flores suficientes: se muestra "Agotado" aunque esté habilitado.
  const soldOut = enabled && !b.available && b.enabled_today;
  const colors = b.recipe.map((r) => r.color_hex).filter(Boolean) as string[];

  return (
    <div className="flex gap-3 rounded-2xl border bg-background p-3">
      <Link href={`/admin/ramos/${b.id}`} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {b.photo_url ? (
          <Image src={b.photo_url} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <span
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 30% 30%, ${colors[0] ?? "var(--accent)"}aa, transparent 60%), radial-gradient(circle at 70% 70%, ${colors[1] ?? colors[0] ?? "var(--secondary)"}aa, transparent 60%)`,
            }}
          />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/admin/ramos/${b.id}`} className="block hover:underline">
          <p className="truncate font-medium">{b.name}</p>
        </Link>
        <p className="text-sm text-muted-foreground">{formatARS(b.price)}</p>
        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
          {b.recipe.map((r) => `${r.qty} ${r.name.toLowerCase()}${r.color_name ? ` ${r.color_name.toLowerCase()}` : ""}`).join(", ") || "Sin receta"}
        </p>
        <div className="mt-1.5 flex items-center gap-2">
          {!enabled ? (
            <Badge variant="outline">No disponible hoy</Badge>
          ) : soldOut ? (
            <Badge variant="destructive">Agotado</Badge>
          ) : (
            <Badge variant="secondary">Hoy: {b.max_qty >= 20 ? "20+" : b.max_qty}</Badge>
          )}
        </div>
      </div>
      <label className="flex shrink-0 flex-col items-center gap-1 text-[11px] text-muted-foreground">
        <Switch checked={enabled} onCheckedChange={(v) => toggle(v)} aria-label={`${b.name} disponible hoy`} />
        Hoy
      </label>
    </div>
  );
}
