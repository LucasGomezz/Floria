"use client";

import { useState, useTransition } from "react";
import { Loader2, Pause, Play, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectClass } from "@/components/admin/field";
import { Section, SettingsForm } from "@/components/admin/settings-form";
import type { ActionState } from "@/lib/actions";
import { formatARS } from "@/lib/format";
import { SUBSCRIPTION_LABEL, SUBSCRIPTION_STATUSES } from "@/lib/validation/platform";
import { resendFloristInvite, saveSubscription, setFloristStatus } from "../actions";

function notify(res: ActionState) {
  if (res?.ok) toast.success(res.message);
  else if (res) toast.error(res.error);
}

export function StatusControl({ id, status }: { id: string; status: "active" | "suspended" }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const active = status === "active";

  function go(next: "active" | "suspended") {
    start(async () => {
      const res = await setFloristStatus(id, next);
      notify(res);
      if (res?.ok) setConfirming(false);
    });
  }

  return (
    <Section
      title="Estado"
      description={
        active
          ? "Activa: la tienda recibe pedidos y el equipo usa el panel."
          : "Suspendida: la tienda muestra “No disponible” y no recibe pedidos. El panel sigue funcionando."
      }
    >
      {active ? (
        confirming ? (
          <div className="space-y-2 rounded-xl bg-destructive/5 p-3">
            <p className="text-sm">La tienda deja de recibir pedidos al instante. Los pedidos que ya están en curso no se tocan.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>Volver</Button>
              <Button variant="destructive" size="sm" disabled={pending} onClick={() => go("suspended")}>
                {pending && <Loader2 className="animate-spin" />} Sí, suspender
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <Pause /> Suspender florería
          </Button>
        )
      ) : (
        <Button disabled={pending} onClick={() => go("active")}>
          {pending ? <Loader2 className="animate-spin" /> : <Play />} Activar florería
        </Button>
      )}
    </Section>
  );
}

type Plan = { id: string; name: string; price_monthly: number };

export function SubscriptionForm({
  id,
  plans,
  defaults,
}: {
  id: string;
  plans: Plan[];
  defaults: { plan_id: string; subscription_status: (typeof SUBSCRIPTION_STATUSES)[number]; trial_ends_at: string };
}) {
  const [status, setStatus] = useState(defaults.subscription_status);
  return (
    <SettingsForm action={saveSubscription} submitLabel="Guardar plan">
      {(errors) => (
        <Section title="Plan y suscripción" description="El cobro todavía es manual: acá se registra cómo está cada florería.">
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan" htmlFor="sub-plan" error={errors.plan_id}>
              <select id="sub-plan" name="plan_id" defaultValue={defaults.plan_id} className={selectClass}>
                {!defaults.plan_id && <option value="">Sin plan</option>}
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.price_monthly ? `${formatARS(p.price_monthly)}/mes` : "Gratis"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Suscripción" htmlFor="sub-status" error={errors.subscription_status}>
              <select
                id="sub-status"
                name="subscription_status"
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className={selectClass}
              >
                {SUBSCRIPTION_STATUSES.map((s) => (
                  <option key={s} value={s}>{SUBSCRIPTION_LABEL[s]}</option>
                ))}
              </select>
            </Field>
          </div>
          {status === "trialing" ? (
            <Field label="La prueba vence el" htmlFor="sub-trial" error={errors.trial_ends_at} className="sm:max-w-56">
              <Input id="sub-trial" name="trial_ends_at" type="date" defaultValue={defaults.trial_ends_at} className="h-10" />
            </Field>
          ) : (
            <input type="hidden" name="trial_ends_at" value={defaults.trial_ends_at} />
          )}
        </Section>
      )}
    </SettingsForm>
  );
}

export function ResendInviteButton({ floristId, userId }: { floristId: string; userId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => start(async () => notify(await resendFloristInvite(floristId, userId)))}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Send />} Reenviar
    </Button>
  );
}
