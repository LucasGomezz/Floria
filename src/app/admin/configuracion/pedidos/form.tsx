"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field, MoneyInput } from "@/components/admin/field";
import { saveOrderSettings } from "../actions";
import { Section, SettingsForm } from "@/components/admin/settings-form";

type Defaults = {
  min_flowers: number;
  max_flowers: number;
  min_order_amount: number;
  payment_methods: string[];
  transfer_alias: string | null;
  transfer_cbu: string | null;
  transfer_holder: string | null;
  pickup_instructions: string | null;
};

export function OrderSettingsForm({ defaults: d }: { defaults: Defaults }) {
  const [cash, setCash] = useState(d.payment_methods.includes("cash"));
  const [transfer, setTransfer] = useState(d.payment_methods.includes("transfer"));

  return (
    <SettingsForm action={saveOrderSettings}>
      {(errors) => (
        <>
          <Section title="Armá tu ramo" description="Límites para los ramos que arman tus clientes flor por flor.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Mínimo de flores" htmlFor="minf" error={errors.min_flowers}>
                <Input id="minf" name="min_flowers" inputMode="numeric" defaultValue={d.min_flowers} className="h-10" />
              </Field>
              <Field label="Máximo de flores" htmlFor="maxf" error={errors.max_flowers}>
                <Input id="maxf" name="max_flowers" inputMode="numeric" defaultValue={d.max_flowers} className="h-10" />
              </Field>
            </div>
          </Section>

          <Section title="Pedido mínimo">
            <Field label="Monto mínimo por pedido" htmlFor="mino" error={errors.min_order_amount} hint="Sin contar el envío. 0 = sin mínimo.">
              <MoneyInput id="mino" name="min_order_amount" defaultValue={d.min_order_amount} />
            </Field>
          </Section>

          <Section title="Cómo te pagan">
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Efectivo</span>
                <span className="block text-xs text-muted-foreground">Pagan al retirar o al recibir.</span>
              </span>
              <Switch checked={cash} onCheckedChange={setCash} />
              <input type="hidden" name="accept_cash" value={String(cash)} />
            </label>
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Transferencia</span>
                <span className="block text-xs text-muted-foreground">Ven tus datos y suben el comprobante.</span>
              </span>
              <Switch checked={transfer} onCheckedChange={setTransfer} />
              <input type="hidden" name="accept_transfer" value={String(transfer)} />
            </label>
            {errors.accept_cash && <p className="text-sm text-destructive" role="alert">{errors.accept_cash}</p>}
            {transfer && (
              <div className="grid gap-4 rounded-xl bg-muted/50 p-3 sm:grid-cols-2">
                <Field label="Alias" htmlFor="alias" error={errors.transfer_alias}>
                  <Input id="alias" name="transfer_alias" defaultValue={d.transfer_alias ?? ""} className="h-10 bg-background" />
                </Field>
                <Field label="CBU / CVU" htmlFor="cbu" error={errors.transfer_cbu}>
                  <Input id="cbu" name="transfer_cbu" inputMode="numeric" defaultValue={d.transfer_cbu ?? ""} className="h-10 bg-background" />
                </Field>
                <Field label="Titular" htmlFor="holder" error={errors.transfer_holder} className="sm:col-span-2">
                  <Input id="holder" name="transfer_holder" defaultValue={d.transfer_holder ?? ""} className="h-10 bg-background" />
                </Field>
              </div>
            )}
            {!transfer && (
              <>
                <input type="hidden" name="transfer_alias" value={d.transfer_alias ?? ""} />
                <input type="hidden" name="transfer_cbu" value={d.transfer_cbu ?? ""} />
                <input type="hidden" name="transfer_holder" value={d.transfer_holder ?? ""} />
              </>
            )}
            <p className="text-xs text-muted-foreground">Mercado Pago llega en una próxima actualización.</p>
          </Section>

          <Section title="Retiro en el local">
            <Field label="Instrucciones para retirar" htmlFor="pick" error={errors.pickup_instructions} hint="Se muestran al elegir retiro y en el pedido.">
              <Textarea id="pick" name="pickup_instructions" defaultValue={d.pickup_instructions ?? ""} rows={2} maxLength={300} placeholder="Retirá por el mostrador con tu código de pedido." />
            </Field>
          </Section>
        </>
      )}
    </SettingsForm>
  );
}
