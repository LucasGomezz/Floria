"use client";

import { submitWith } from "@/lib/forms";
import { useActionState, useState, useTransition } from "react";
import Image from "next/image";
import { Archive, ArchiveRestore, Gift, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Field, MoneyInput } from "@/components/admin/field";
import { PhotoInput } from "@/components/admin/photo-input";
import { formatARS } from "@/lib/format";
import type { ActionState } from "@/lib/actions";
import { EXTRA_CATEGORIES, type ExtraCategory } from "@/lib/validation/catalog";
import { saveExtra, setExtraActive } from "./actions";

export type ExtraItem = {
  id: string;
  name: string;
  category: ExtraCategory;
  description: string | null;
  price: number;
  stock: number | null;
  photo_url: string | null;
  active: boolean;
};

export function ExtraList({ floristId, extras }: { floristId: string; extras: ExtraItem[] }) {
  const [editing, setEditing] = useState<ExtraItem | "new" | null>(null);
  const active = extras.filter((e) => e.active);
  const archived = extras.filter((e) => !e.active);

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Extras</h1>
          <p className="text-sm text-muted-foreground">Envoltorios, tarjetas, cajas y regalos para sumar al ramo.</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus /> Nuevo extra
        </Button>
      </div>

      {active.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-background p-8 text-center text-muted-foreground">Todavía no hay extras.</p>
      ) : (
        <ExtraRows extras={active} onSelect={setEditing} />
      )}

      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">Archivados ({archived.length})</summary>
          <div className="mt-3">
            <ExtraRows extras={archived} onSelect={setEditing} />
          </div>
        </details>
      )}

      <ExtraSheet
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        floristId={floristId}
        extra={editing === "new" ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function ExtraRows({ extras, onSelect }: { extras: ExtraItem[]; onSelect: (e: ExtraItem) => void }) {
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-background">
      {extras.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => onSelect(e)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/50">
            <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">
              {e.photo_url ? (
                <Image src={e.photo_url} alt="" fill sizes="48px" className="object-cover" />
              ) : (
                <Gift className="size-5 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{e.name}</p>
              <p className="text-xs text-muted-foreground">{EXTRA_CATEGORIES[e.category]}</p>
            </div>
            <div className="text-right">
              <p className="font-medium tabular-nums">{formatARS(e.price)}</p>
              {e.stock === null ? (
                <p className="text-xs text-muted-foreground">sin control de stock</p>
              ) : e.stock === 0 ? (
                <Badge variant="destructive">Sin stock</Badge>
              ) : (
                <p className="text-xs text-muted-foreground">Quedan {e.stock}</p>
              )}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ExtraSheet({
  floristId,
  extra,
  open,
  onClose,
}: {
  floristId: string;
  extra: ExtraItem | null;
  open: boolean;
  onClose: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [toggling, startToggle] = useTransition();
  const [state, action, saving] = useActionState(async (prev: ActionState, formData: FormData) => {
    const res = await saveExtra(prev, formData);
    if (res?.ok) {
      toast.success(res.message);
      onClose();
    }
    return res;
  }, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  function toggleActive() {
    if (!extra) return;
    startToggle(async () => {
      const res = await setExtraActive(extra.id, !extra.active);
      if (res?.ok) {
        toast.success(res.message);
        onClose();
      } else if (res) toast.error(res.error);
    });
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl">{extra ? extra.name : "Nuevo extra"}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submitWith(action)} className="grid gap-4 px-4">
          {extra && <input type="hidden" name="id" value={extra.id} />}
          <Field label="Nombre" htmlFor="extra-name" error={errors.name}>
            <Input id="extra-name" name="name" defaultValue={extra?.name} placeholder="Papel kraft, Tarjeta, Bombones…" className="h-10" required />
          </Field>
          <Field label="Categoría" htmlFor="extra-category" error={errors.category}>
            <select
              id="extra-category"
              name="category"
              defaultValue={extra?.category ?? "wrapping"}
              className="h-10 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            >
              {Object.entries(EXTRA_CATEGORIES).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Descripción" htmlFor="extra-desc" error={errors.description} hint="Opcional">
            <Textarea id="extra-desc" name="description" defaultValue={extra?.description ?? ""} rows={2} maxLength={300} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio" htmlFor="extra-price" error={errors.price}>
              <MoneyInput id="extra-price" name="price" defaultValue={extra?.price ?? ""} placeholder="3000" required />
            </Field>
            <Field label="Stock" htmlFor="extra-stock" error={errors.stock} hint="Vacío = sin control">
              <Input id="extra-stock" name="stock" inputMode="numeric" defaultValue={extra?.stock ?? ""} className="h-10" autoComplete="off" />
            </Field>
          </div>
          <Field label="Foto" error={errors.photo_url}>
            <PhotoInput floristId={floristId} folder="extras" defaultValue={extra?.photo_url} onUploadingChange={setUploading} />
          </Field>
          {state && !state.ok && !state.fieldErrors && <p className="text-sm text-destructive">{state.error}</p>}
          <SheetFooter className="px-0">
            <Button type="submit" size="lg" disabled={saving || uploading}>
              {saving && <Loader2 className="animate-spin" />} Guardar
            </Button>
            {extra && (
              <Button type="button" variant="ghost" onClick={toggleActive} disabled={toggling}>
                {extra.active ? <Archive /> : <ArchiveRestore />} {extra.active ? "Archivar" : "Reactivar"}
              </Button>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
