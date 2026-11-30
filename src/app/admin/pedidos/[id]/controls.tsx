"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, ExternalLink, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";
import { movableStatuses, nextStep, PAYMENT_STATUS_LABEL, STATUS_LABEL, type Fulfillment, type OrderStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { changeStatus, saveInternalNotes, setPaid } from "../actions";

export function StatusActions({ orderId, status, fulfillment }: { orderId: string; status: OrderStatus; fulfillment: Fulfillment }) {
  const [pending, start] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const step = nextStep(status, fulfillment);
  const others = movableStatuses(status, fulfillment).filter((s) => s !== step?.to);

  if (status === "delivered" || status === "cancelled") {
    return (
      <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
        Este pedido está {status === "delivered" ? "entregado" : "cancelado"} y ya no se puede mover.
      </p>
    );
  }

  function go(to: OrderStatus, note?: string) {
    start(async () => {
      const res = await changeStatus(orderId, to, note);
      if (res && !res.ok) toast.error(res.error);
      else {
        toast.success(STATUS_LABEL[to]);
        setCancelling(false);
      }
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-background p-4">
      {step && (
        <Button size="lg" className="h-12 w-full text-base" disabled={pending} onClick={() => go(step.to)}>
          {pending && <Loader2 className="animate-spin" />} {step.label}
        </Button>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {others.length > 0 && <span className="text-muted-foreground">Mover a:</span>}
        {others.map((s) => (
          <Button key={s} variant="outline" size="sm" disabled={pending} onClick={() => go(s)}>
            {STATUS_LABEL[s]}
          </Button>
        ))}
        <Button variant="ghost" size="sm" className="ml-auto text-destructive" onClick={() => setCancelling((v) => !v)} disabled={pending}>
          <XCircle /> Cancelar pedido
        </Button>
      </div>
      {cancelling && (
        <div className="space-y-2 rounded-xl bg-destructive/5 p-3">
          <p className="text-sm">Se repone el stock de flores y extras, y se le avisa al cliente si dejó email.</p>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional, lo ve el cliente)" rows={2} maxLength={300} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCancelling(false)}>Volver</Button>
            <Button variant="destructive" size="sm" disabled={pending} onClick={() => go("cancelled", reason)}>
              {pending && <Loader2 className="animate-spin" />} Sí, cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function PaymentPanel({
  orderId,
  method,
  status,
  receiptUrl,
  closed,
}: {
  orderId: string;
  method: string;
  status: keyof typeof PAYMENT_STATUS_LABEL;
  receiptUrl: string | null;
  closed: boolean;
}) {
  const [pending, start] = useTransition();
  const paid = status === "paid";

  function toggle() {
    start(async () => {
      const res = await setPaid(orderId, !paid);
      if (res && !res.ok) toast.error(res.error);
      else if (res?.ok) toast.success(res.message);
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-background p-4">
      <h2 className="font-sans text-sm font-semibold text-muted-foreground uppercase">Pago</h2>
      <p>
        {method} ·{" "}
        <span className={cn("font-medium", paid ? "text-emerald-700" : status === "receipt_uploaded" ? "text-amber-700" : "")}>
          {PAYMENT_STATUS_LABEL[status]}
        </span>
      </p>
      {receiptUrl && (
        <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <ExternalLink className="size-4" /> Ver comprobante
        </a>
      )}
      {!closed && (
        <Button variant={paid ? "ghost" : "outline"} className="w-full" disabled={pending} onClick={toggle}>
          {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
          {paid ? "Marcar como pendiente" : "Marcar como pagado"}
        </Button>
      )}
    </section>
  );
}

export function NotesForm({ orderId, notes }: { orderId: string; notes: string | null }) {
  const [state, action, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const res = await saveInternalNotes(prev, fd);
    if (res?.ok) toast.success(res.message);
    else if (res) toast.error(res.error);
    return res;
  }, null);

  return (
    <form action={action} className="space-y-2 rounded-2xl border bg-background p-4">
      <label htmlFor="notes" className="font-sans text-sm font-semibold text-muted-foreground uppercase">Notas internas</label>
      <input type="hidden" name="id" value={orderId} />
      <Textarea id="notes" name="notes" defaultValue={notes ?? ""} rows={3} maxLength={1000} placeholder="Solo las ve el equipo" />
      {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Guardar nota
      </Button>
    </form>
  );
}
