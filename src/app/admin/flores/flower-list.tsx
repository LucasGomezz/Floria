"use client";

import { submitWith } from "@/lib/forms";
import { useActionState, useState, useTransition } from "react";
import Image from "next/image";
import { Archive, ArchiveRestore, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatARS } from "@/lib/format";
import type { ActionState } from "@/lib/actions";
import { FlowerFields } from "./flower-fields";
import { saveFlower, setFlowerActive } from "./actions";

export type FlowerItem = {
  id: string;
  name: string;
  color_name: string | null;
  color_hex: string | null;
  photo_url: string | null;
  base_price: number;
  active: boolean;
  bouquets: number;
};

export function FlowerList({ floristId, flowers }: { floristId: string; flowers: FlowerItem[] }) {
  const [editing, setEditing] = useState<FlowerItem | "new" | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const active = flowers.filter((f) => f.active);
  const archived = flowers.filter((f) => !f.active);

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Flores</h1>
          <p className="text-sm text-muted-foreground">Tu catálogo de flores con su precio base por tallo.</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus /> Nueva flor
        </Button>
      </div>

      {active.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-background p-8 text-center text-muted-foreground">
          Todavía no hay flores activas.
        </p>
      ) : (
        <FlowerGrid flowers={active} onSelect={setEditing} />
      )}

      {archived.length > 0 && (
        <div className="space-y-3">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
            <Archive /> {showArchived ? "Ocultar" : "Ver"} archivadas ({archived.length})
          </Button>
          {showArchived && <FlowerGrid flowers={archived} onSelect={setEditing} />}
        </div>
      )}

      <FlowerSheet
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        floristId={floristId}
        flower={editing === "new" ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function FlowerGrid({ flowers, onSelect }: { flowers: FlowerItem[]; onSelect: (f: FlowerItem) => void }) {
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
      {flowers.map((f) => (
        <li key={f.id}>
          <button
            type="button"
            onClick={() => onSelect(f)}
            className="group w-full overflow-hidden rounded-2xl border bg-background text-left transition-shadow hover:shadow-md"
          >
            <div className="relative aspect-square" style={{ backgroundColor: f.color_hex ?? "var(--secondary)" }}>
              {f.photo_url && (
                <Image src={f.photo_url} alt="" fill sizes="(min-width: 1024px) 16vw, (min-width: 640px) 25vw, 33vw" className="object-cover" />
              )}
              {!f.active && <Badge variant="secondary" className="absolute top-2 left-2">Archivada</Badge>}
            </div>
            <div className="p-2">
              <p className="truncate text-sm font-medium">{f.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {f.color_name ?? "Sin color"} · {formatARS(f.base_price)}
              </p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function FlowerSheet({
  floristId,
  flower,
  open,
  onClose,
}: {
  floristId: string;
  flower: FlowerItem | null;
  open: boolean;
  onClose: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [toggling, startToggle] = useTransition();
  const [state, action, saving] = useActionState(async (prev: ActionState, formData: FormData) => {
    const res = await saveFlower(prev, formData);
    if (res?.ok) {
      toast.success(res.message);
      onClose();
    }
    return res;
  }, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  function toggleActive() {
    if (!flower) return;
    startToggle(async () => {
      const res = await setFlowerActive(flower.id, !flower.active);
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
          <SheetTitle className="text-xl">{flower ? flower.name : "Nueva flor"}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submitWith(action)} className="grid gap-4 px-4">
          {flower && <input type="hidden" name="id" value={flower.id} />}
          <FlowerFields floristId={floristId} defaults={flower ?? {}} errors={errors} onUploadingChange={setUploading} />
          {state && !state.ok && !state.fieldErrors && <p className="text-sm text-destructive">{state.error}</p>}
          <SheetFooter className="px-0">
            <Button type="submit" size="lg" disabled={saving || uploading}>
              {saving && <Loader2 className="animate-spin" />} Guardar
            </Button>
            {flower && (
              <div className="space-y-1.5 pt-2">
                <Button type="button" variant="ghost" className="w-full" onClick={toggleActive} disabled={toggling}>
                  {flower.active ? <Archive /> : <ArchiveRestore />}
                  {flower.active ? "Archivar flor" : "Reactivar flor"}
                </Button>
                {flower.active && (
                  <p className="text-center text-xs text-muted-foreground">
                    Archivada no aparece en el stock ni en “Armá tu ramo”.
                    {flower.bouquets > 0 && ` Está en ${flower.bouquets} ${flower.bouquets === 1 ? "ramo" : "ramos"}.`}
                  </p>
                )}
              </div>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
