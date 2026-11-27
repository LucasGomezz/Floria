"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowLeft, Loader2, Minus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field, MoneyInput } from "@/components/admin/field";
import { PhotoInput } from "@/components/admin/photo-input";
import { formatARS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveBouquet, setBouquetActive } from "./actions";

export type RecipeFlower = {
  id: string;
  name: string;
  color_name: string | null;
  color_hex: string | null;
  base_price: number;
  active: boolean;
  available: number;
};

type Bouquet = {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  price: number;
  enabled_today: boolean;
  track_stock: boolean;
  active: boolean;
  sort: number;
  recipe: { flower_id: string; qty: number }[];
};

export function BouquetForm({
  floristId,
  flowers,
  bouquet,
}: {
  floristId: string;
  flowers: RecipeFlower[];
  bouquet?: Bouquet;
}) {
  const [name, setName] = useState(bouquet?.name ?? "");
  const [description, setDescription] = useState(bouquet?.description ?? "");
  const [price, setPrice] = useState(bouquet ? String(bouquet.price) : "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(bouquet?.photo_url ?? null);
  const [enabledToday, setEnabledToday] = useState(bouquet?.enabled_today ?? true);
  const [trackStock, setTrackStock] = useState(bouquet?.track_stock ?? true);
  const [recipe, setRecipe] = useState(bouquet?.recipe ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [saving, startSave] = useTransition();
  const [archiving, startArchive] = useTransition();

  const byId = new Map(flowers.map((f) => [f.id, f]));
  const stems = recipe.reduce((s, r) => s + r.qty, 0);
  const cost = recipe.reduce((s, r) => s + (byId.get(r.flower_id)?.base_price ?? 0) * r.qty, 0);
  const canMakeToday = recipe.length
    ? Math.min(...recipe.map((r) => Math.floor((byId.get(r.flower_id)?.available ?? 0) / r.qty)))
    : 0;

  function addFlower(id: string) {
    setRecipe((rs) =>
      rs.some((r) => r.flower_id === id)
        ? rs.map((r) => (r.flower_id === id ? { ...r, qty: r.qty + 1 } : r))
        : [...rs, { flower_id: id, qty: 1 }],
    );
  }
  function setQty(id: string, qty: number) {
    setRecipe((rs) => (qty <= 0 ? rs.filter((r) => r.flower_id !== id) : rs.map((r) => (r.flower_id === id ? { ...r, qty } : r))));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startSave(async () => {
      const res = await saveBouquet({
        id: bouquet?.id ?? null,
        name,
        description,
        price,
        photo_url: photoUrl,
        enabled_today: enabledToday,
        track_stock: trackStock,
        active: bouquet?.active ?? true,
        sort: bouquet?.sort ?? 0,
        recipe,
      });
      // Si salió bien, el action redirige; acá solo llegan errores.
      if (res && !res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
      }
    });
  }

  function toggleActive() {
    if (!bouquet) return;
    startArchive(async () => {
      const res = await setBouquetActive(bouquet.id, !bouquet.active);
      if (res && !res.ok) toast.error(res.error);
    });
  }

  const available = flowers.filter((f) => f.active || recipe.some((r) => r.flower_id === f.id));

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5 pb-24">
      <div className="flex items-center gap-2">
        <Link href="/admin/ramos" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Volver a ramos">
          <ArrowLeft />
        </Link>
        <h1 className="text-3xl">{bouquet ? "Editar ramo" : "Nuevo ramo"}</h1>
      </div>

      <Card>
        <CardContent className="grid gap-4">
          <Field label="Nombre" htmlFor="b-name" error={errors.name}>
            <Input id="b-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ramo clásico de rosas" className="h-10" required />
          </Field>
          <Field label="Descripción" htmlFor="b-desc" error={errors.description} hint="Opcional. Se ve en la tienda.">
            <Textarea id="b-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} />
          </Field>
          <Field label="Foto" error={errors.photo_url}>
            <PhotoInput floristId={floristId} folder="bouquets" defaultValue={photoUrl} onChange={setPhotoUrl} onUploadingChange={setUploading} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Receta</CardTitle>
          <p className="text-sm text-muted-foreground">Qué flores lleva. Con “Descontar stock” activado, cada venta las resta del stock de hoy.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {recipe.length > 0 ? (
            <ul className="divide-y rounded-xl border">
              {recipe.map((r) => {
                const f = byId.get(r.flower_id);
                return (
                  <li key={r.flower_id} className="flex items-center gap-3 p-2.5">
                    <span className="size-6 shrink-0 rounded-full border" style={{ backgroundColor: f?.color_hex ?? "var(--secondary)" }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {f?.name} <span className="font-normal text-muted-foreground">{f?.color_name}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Hoy hay {f?.available ?? 0}
                        {f && !f.active && " · archivada"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="outline" size="icon" className="size-9 rounded-full" onClick={() => setQty(r.flower_id, r.qty - 1)} aria-label={`Restar ${f?.name}`}>
                        <Minus />
                      </Button>
                      <span className="w-8 text-center font-semibold tabular-nums">{r.qty}</span>
                      <Button type="button" variant="outline" size="icon" className="size-9 rounded-full" onClick={() => setQty(r.flower_id, r.qty + 1)} aria-label={`Sumar ${f?.name}`}>
                        <Plus />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => setQty(r.flower_id, 0)} aria-label={`Quitar ${f?.name}`}>
                        <X />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={cn("rounded-xl border border-dashed p-4 text-center text-sm", errors.recipe ? "border-destructive text-destructive" : "text-muted-foreground")}>
              {errors.recipe ?? "Tocá las flores de abajo para armar la receta."}
            </p>
          )}

          <div>
            <p className="mb-2 text-sm font-medium">Sumar flor</p>
            {available.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Primero cargá flores en <Link href="/admin/flores" className="underline">Flores</Link>.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {available.filter((f) => f.active).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => addFlower(f.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted active:scale-95"
                  >
                    <span className="size-3 rounded-full border" style={{ backgroundColor: f.color_hex ?? "var(--secondary)" }} />
                    {f.name} {f.color_name && <span className="text-muted-foreground">{f.color_name}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {recipe.length > 0 && (
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-3 text-center text-sm">
              <div>
                <p className="text-lg font-semibold tabular-nums">{stems}</p>
                <p className="text-xs text-muted-foreground">tallos</p>
              </div>
              <div>
                <p className="text-lg font-semibold tabular-nums">{formatARS(cost)}</p>
                <p className="text-xs text-muted-foreground">en flores (precio base)</p>
              </div>
              <div>
                <p className={cn("text-lg font-semibold tabular-nums", trackStock && canMakeToday === 0 && "text-destructive")}>
                  {trackStock ? canMakeToday : "—"}
                </p>
                <p className="text-xs text-muted-foreground">se pueden armar hoy</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-5">
          <Field label="Precio de venta" htmlFor="b-price" error={errors.price} hint={cost > 0 ? `Las flores suman ${formatARS(cost)} a precio base.` : undefined}>
            <MoneyInput id="b-price" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="25000" required />
          </Field>
          <SwitchRow
            label="Disponible hoy"
            description="Apagalo si hoy no lo vas a hacer. Se muestra igual cuando no alcanzan las flores, como “Agotado”."
            checked={enabledToday}
            onChange={setEnabledToday}
          />
          <SwitchRow
            label="Descontar stock"
            description="Cada venta resta las flores de la receta del stock de hoy."
            checked={trackStock}
            onChange={setTrackStock}
          />
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {bouquet ? (
          <Button type="button" variant="ghost" onClick={toggleActive} disabled={archiving}>
            {bouquet.active ? <Archive /> : <ArchiveRestore />} {bouquet.active ? "Archivar ramo" : "Reactivar ramo"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={saving || uploading}>
          {saving && <Loader2 className="animate-spin" />} {bouquet ? "Guardar cambios" : "Crear ramo"}
        </Button>
      </div>
    </form>
  );
}

function SwitchRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
      <Switch checked={checked} onCheckedChange={(v) => onChange(v)} />
    </label>
  );
}
