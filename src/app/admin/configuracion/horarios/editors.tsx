"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/admin/field";
import { formatDateLong } from "@/lib/format";
import { LEAD_OPTIONS, SLOT_OPTIONS, type HourRow } from "@/lib/validation/settings";
import { addClosure, removeClosure, saveHours, saveSlots } from "../actions";
import { Section, SettingsForm } from "@/components/admin/settings-form";

// Lunes primero, como se piensa la semana en un local.
const DAYS = [
  { weekday: 1, label: "Lunes" },
  { weekday: 2, label: "Martes" },
  { weekday: 3, label: "Miércoles" },
  { weekday: 4, label: "Jueves" },
  { weekday: 5, label: "Viernes" },
  { weekday: 6, label: "Sábado" },
  { weekday: 0, label: "Domingo" },
];

type Range = { opens_at: string; closes_at: string };

export function HoursEditor({ initial }: { initial: HourRow[] }) {
  const [byDay, setByDay] = useState<Record<number, Range[]>>(() => {
    const m: Record<number, Range[]> = {};
    for (const h of initial) (m[h.weekday] ??= []).push({ opens_at: h.opens_at, closes_at: h.closes_at });
    return m;
  });
  const [saving, start] = useTransition();

  function set(weekday: number, ranges: Range[]) {
    setByDay((m) => ({ ...m, [weekday]: ranges }));
  }

  function copyToAll(weekday: number) {
    const src = byDay[weekday] ?? [];
    setByDay((m) => Object.fromEntries(DAYS.map((d) => [d.weekday, (m[d.weekday]?.length ? src : m[d.weekday]) ?? []])));
    toast("Copiado a los días abiertos");
  }

  function save() {
    const rows = Object.entries(byDay).flatMap(([wd, ranges]) => ranges.map((r) => ({ weekday: Number(wd), ...r })));
    start(async () => {
      const res = await saveHours(rows);
      if (res?.ok) toast.success(res.message);
      else if (res) toast.error(res.error);
    });
  }

  return (
    <Section title="Horario de atención" description="Las franjas de retiro y envío se arman con estos horarios. Para horario cortado, agregá un segundo rango.">
      <ul className="divide-y">
        {DAYS.map((d) => {
          const ranges = byDay[d.weekday] ?? [];
          const open = ranges.length > 0;
          return (
            <li key={d.weekday} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
              <label className="flex w-36 shrink-0 items-center gap-3 pt-1.5">
                <Switch
                  checked={open}
                  onCheckedChange={(v) => set(d.weekday, v ? [{ opens_at: "09:00", closes_at: "18:00" }] : [])}
                  aria-label={`${d.label} abierto`}
                />
                <span className={open ? "font-medium" : "text-muted-foreground"}>{d.label}</span>
              </label>
              {open ? (
                <div className="flex flex-1 flex-col gap-2">
                  {ranges.map((r, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        type="time"
                        value={r.opens_at}
                        onChange={(e) => set(d.weekday, ranges.map((x, j) => (j === i ? { ...x, opens_at: e.target.value } : x)))}
                        className="h-10 w-28"
                        aria-label={`${d.label} abre`}
                      />
                      <span className="text-sm text-muted-foreground">a</span>
                      <Input
                        type="time"
                        value={r.closes_at}
                        onChange={(e) => set(d.weekday, ranges.map((x, j) => (j === i ? { ...x, closes_at: e.target.value } : x)))}
                        className="h-10 w-28"
                        aria-label={`${d.label} cierra`}
                      />
                      {ranges.length > 1 && (
                        <Button type="button" variant="ghost" size="icon" onClick={() => set(d.weekday, ranges.filter((_, j) => j !== i))} aria-label="Quitar rango">
                          <X />
                        </Button>
                      )}
                    </div>
                  ))}
                  <div className="flex gap-3 text-sm">
                    {ranges.length < 3 && (
                      <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() => set(d.weekday, [...ranges, { opens_at: "16:00", closes_at: "20:00" }])}
                      >
                        + Horario cortado
                      </button>
                    )}
                    <button type="button" className="text-muted-foreground hover:underline" onClick={() => copyToAll(d.weekday)}>
                      Copiar a todos
                    </button>
                  </div>
                </div>
              ) : (
                <span className="pt-2 text-sm text-muted-foreground">Cerrado</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end">
        <Button size="lg" onClick={save} disabled={saving}>
          {saving && <Loader2 className="animate-spin" />} Guardar horarios
        </Button>
      </div>
    </Section>
  );
}

export function SlotsForm({
  defaults,
}: {
  defaults: { slot_minutes: number; slot_capacity: number | null; min_lead_minutes: number; max_days_ahead: number };
}) {
  const select =
    "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";
  return (
    <SettingsForm action={saveSlots} submitLabel="Guardar franjas">
      {(errors) => (
        <Section title="Franjas de entrega" description="Cómo eligen el horario tus clientes al pedir.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Duración de cada franja" htmlFor="slot" error={errors.slot_minutes}>
              <select id="slot" name="slot_minutes" defaultValue={defaults.slot_minutes} className={select}>
                {SLOT_OPTIONS.map((m) => (
                  <option key={m} value={m}>{m < 60 ? `${m} minutos` : m % 60 ? `${m / 60} horas` : m === 60 ? "1 hora" : `${m / 60} horas`}</option>
                ))}
              </select>
            </Field>
            <Field label="Pedidos por franja" htmlFor="cap" error={errors.slot_capacity} hint="Vacío = sin límite.">
              <Input id="cap" name="slot_capacity" inputMode="numeric" defaultValue={defaults.slot_capacity ?? ""} placeholder="Sin límite" className="h-10" />
            </Field>
            <Field label="Anticipación mínima" htmlFor="lead" error={errors.min_lead_minutes} hint="Cuánto antes tienen que pedir.">
              <select id="lead" name="min_lead_minutes" defaultValue={defaults.min_lead_minutes} className={select}>
                {LEAD_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
                {!LEAD_OPTIONS.some((o) => o.value === defaults.min_lead_minutes) && (
                  <option value={defaults.min_lead_minutes}>{defaults.min_lead_minutes} minutos</option>
                )}
              </select>
            </Field>
            <Field label="Días hacia adelante" htmlFor="ahead" error={errors.max_days_ahead} hint="Hasta cuántos días se puede reservar.">
              <Input id="ahead" name="max_days_ahead" inputMode="numeric" defaultValue={defaults.max_days_ahead} className="h-10" />
            </Field>
          </div>
        </Section>
      )}
    </SettingsForm>
  );
}

export function ClosuresEditor({ closures, today }: { closures: { id: string; date: string; reason: string | null }[]; today: string }) {
  const [removing, start] = useTransition();
  return (
    <Section title="Días cerrados" description="Feriados, vacaciones o días especiales: ese día no se pueden elegir franjas.">
      {closures.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {closures.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                <span className="first-letter:uppercase">{formatDateLong(c.date)}</span>
                {c.reason && <span className="text-muted-foreground"> · {c.reason}</span>}
              </span>
              <Button
                variant="ghost"
                size="icon"
                disabled={removing}
                aria-label="Quitar día cerrado"
                onClick={() =>
                  start(async () => {
                    const res = await removeClosure(c.id);
                    if (res && !res.ok) toast.error(res.error);
                  })
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <SettingsForm action={addClosure} submitLabel="Agregar día cerrado" resetOnSuccess>
        {(errors) => (
          <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
            <Field label="Fecha" htmlFor="c-date" error={errors.date}>
              <Input id="c-date" name="date" type="date" min={today} className="h-10" required />
            </Field>
            <Field label="Motivo (opcional)" htmlFor="c-reason" error={errors.reason}>
              <Input id="c-reason" name="reason" placeholder="Feriado, vacaciones…" className="h-10" maxLength={100} />
            </Field>
          </div>
        )}
      </SettingsForm>
    </Section>
  );
}

