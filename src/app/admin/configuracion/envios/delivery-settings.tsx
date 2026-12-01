"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { Loader2, Pause, Pencil, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field, MoneyInput } from "@/components/admin/field";
import type { ActionState } from "@/lib/actions";
import { formatARS } from "@/lib/format";
import { submitWith } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { saveZone, setDeliveryEnabled, setZoneActive } from "../actions";
import { Section } from "@/components/admin/settings-form";

type Zone = { id: string; name: string; cost: number; active: boolean };

export function DeliverySettings({ enabled, zones }: { enabled: boolean; zones: Zone[] }) {
  const [on, setOn] = useOptimistic(enabled);
  const [, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const activeZones = zones.filter((z) => z.active).length;

  function toggle(v: boolean) {
    start(async () => {
      setOn(v);
      const res = await setDeliveryEnabled(v);
      if (res?.ok) toast.success(res.message);
      else if (res) toast.error(res.error);
    });
  }

  return (
    <div className="space-y-5">
      <Section title="Envío a domicilio">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">Hacer envíos</span>
            <span className="block text-xs text-muted-foreground">
              Si está apagado, en la tienda solo se puede retirar en el local.
            </span>
          </span>
          <Switch checked={on} onCheckedChange={toggle} aria-label="Hacer envíos" />
        </label>
        {on && activeZones === 0 && <p className="text-sm text-destructive">No hay zonas activas: agregá una.</p>}
      </Section>

      <Section
        title="Zonas y precios"
        description="El cliente elige su zona al pedir y se le suma el costo. Usá nombres que reconozcan: barrios, localidades o “Hasta 3 km”."
      >
        {zones.length > 0 && (
          <ul className="divide-y rounded-xl border">
            {zones.map((z) =>
              editing === z.id ? (
                <li key={z.id} className="p-3">
                  <ZoneForm zone={z} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <ZoneRow key={z.id} zone={z} onEdit={() => setEditing(z.id)} />
              ),
            )}
          </ul>
        )}
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="mb-2 text-sm font-medium">Nueva zona</p>
          <ZoneForm />
        </div>
      </Section>
    </div>
  );
}

function ZoneRow({ zone: z, onEdit }: { zone: Zone; onEdit: () => void }) {
  const [pending, start] = useTransition();
  return (
    <li className={cn("flex items-center gap-2 px-3 py-2", !z.active && "opacity-60")}>
      <span className="min-w-0 flex-1 truncate">
        {z.name} {!z.active && <span className="text-xs text-muted-foreground">(pausada)</span>}
      </span>
      <span className="font-medium tabular-nums">{z.cost === 0 ? "Gratis" : formatARS(z.cost)}</span>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Editar ${z.name}`}>
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label={z.active ? `Pausar ${z.name}` : `Reactivar ${z.name}`}
        onClick={() =>
          start(async () => {
            const res = await setZoneActive(z.id, !z.active);
            if (res?.ok) toast.success(res.message);
            else if (res) toast.error(res.error);
          })
        }
      >
        {z.active ? <Pause /> : <Play />}
      </Button>
    </li>
  );
}

function ZoneForm({ zone, onDone }: { zone?: Zone; onDone?: () => void }) {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const res = await saveZone(prev, fd);
    if (res?.ok) {
      toast.success(res.message);
      if (zone) onDone?.();
      else setKey((k) => k + 1); // limpia el formulario de alta
    } else if (res) toast.error(res.error);
    return res;
  }, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form key={key} onSubmit={submitWith(action)} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
      {zone && <input type="hidden" name="id" value={zone.id} />}
      <Field label="Zona" htmlFor={`z-name-${zone?.id ?? "new"}`} error={errors.name}>
        <Input id={`z-name-${zone?.id ?? "new"}`} name="name" defaultValue={zone?.name} placeholder="Palermo" className="h-10 bg-background" />
      </Field>
      <Field label="Costo" htmlFor={`z-cost-${zone?.id ?? "new"}`} error={errors.cost}>
        <MoneyInput id={`z-cost-${zone?.id ?? "new"}`} name="cost" defaultValue={zone?.cost ?? ""} placeholder="3500" className="bg-background" />
      </Field>
      <div className="flex gap-2">
        {zone && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {zone ? "Guardar" : "Agregar"}
        </Button>
      </div>
    </form>
  );
}
