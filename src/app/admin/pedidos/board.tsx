"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { CreditCard, Loader2, MessageSquareText, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatARS, formatTime } from "@/lib/format";
import {
  BOARD_COLUMNS,
  nextStep,
  PAYMENT_STATUS_LABEL,
  relativeDay,
  STATUS_LABEL,
  type Fulfillment,
  type OrderStatus,
} from "@/lib/orders";
import { cn } from "@/lib/utils";
import { changeStatus } from "./actions";

export type BoardOrder = {
  id: string;
  code: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  customer_name: string;
  scheduled_date: string;
  slot_start: string;
  slot_end: string;
  total: number;
  payment_method: "cash" | "transfer" | "mercadopago";
  payment_status: keyof typeof PAYMENT_STATUS_LABEL;
  card_message: string | null;
  created_at: string;
  items: { name: string; qty: number }[];
};

/**
 * Tablero de pedidos. En el celular, una pestaña por columna; en la compu, las
 * columnas abiertas lado a lado y las cerradas (48 h) abajo. Cada tarjeta tiene
 * el botón del paso siguiente; el detalle permite cualquier otro movimiento.
 */
export function OrderBoard({ orders, today }: { orders: BoardOrder[]; today: string }) {
  const [optimistic, move] = useOptimistic(orders, (state, { id, to }: { id: string; to: OrderStatus }) =>
    state.map((o) => (o.id === id ? { ...o, status: to } : o)),
  );
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  const byColumn = (statuses: OrderStatus[]) => optimistic.filter((o) => statuses.includes(o.status));
  const firstWithOrders = BOARD_COLUMNS.slice(0, 4).find((c) => byColumn(c.statuses).length > 0)?.key ?? "new";
  const [tab, setTab] = useState(firstWithOrders);

  function advance(order: BoardOrder, to: OrderStatus) {
    setBusy(order.id);
    startTransition(async () => {
      move({ id: order.id, to });
      const res = await changeStatus(order.id, to);
      setBusy(null);
      if (res && !res.ok) toast.error(res.error);
      else toast.success(`${order.code}: ${STATUS_LABEL[to]}`);
    });
  }

  const card = (o: BoardOrder) => (
    <OrderCard key={o.id} order={o} today={today} busy={busy === o.id} onAdvance={(to) => advance(o, to)} />
  );

  return (
    <div className="space-y-5">
      <h1 className="text-3xl">Pedidos</h1>

      {/* Celular: pestañas */}
      <div className="lg:hidden">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="tablist">
          {BOARD_COLUMNS.map((c) => {
            const count = byColumn(c.statuses).length;
            return (
              <button
                key={c.key}
                role="tab"
                aria-selected={tab === c.key}
                onClick={() => setTab(c.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-background px-3.5 py-2 text-sm",
                  tab === c.key && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {c.label}
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", tab === c.key ? "bg-primary-foreground/20" : "bg-muted")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 space-y-3">
          {(() => {
            const list = byColumn(BOARD_COLUMNS.find((c) => c.key === tab)!.statuses);
            return list.length ? list.map(card) : <Empty />;
          })()}
        </div>
      </div>

      {/* Escritorio: columnas */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-4">
        {BOARD_COLUMNS.slice(0, 4).map((c) => {
          const list = byColumn(c.statuses);
          return (
            <section key={c.key} className="flex min-h-40 flex-col gap-3 rounded-2xl bg-muted/60 p-3">
              <h2 className="flex items-center justify-between px-1 font-sans text-sm font-semibold">
                {c.label} <span className="text-muted-foreground tabular-nums">{list.length}</span>
              </h2>
              {list.map(card)}
            </section>
          );
        })}
      </div>
      <div className="hidden gap-4 lg:grid lg:grid-cols-2">
        {BOARD_COLUMNS.slice(4).map((c) => {
          const list = byColumn(c.statuses);
          return (
            <details key={c.key} className="rounded-2xl bg-muted/40 p-3">
              <summary className="cursor-pointer px-1 text-sm font-semibold">
                {c.label} (últimas 48 h) · {list.length}
              </summary>
              <div className="mt-3 grid gap-3 xl:grid-cols-2">{list.map(card)}</div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

function Empty() {
  return <p className="rounded-2xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">No hay pedidos acá.</p>;
}

function OrderCard({
  order: o,
  today,
  busy,
  onAdvance,
}: {
  order: BoardOrder;
  today: string;
  busy: boolean;
  onAdvance: (to: OrderStatus) => void;
}) {
  const step = nextStep(o.status, o.fulfillment);
  const open = o.status !== "delivered" && o.status !== "cancelled";
  const late = open && o.scheduled_date < today;
  const isToday = o.scheduled_date === today;
  const items = o.items.map((i) => `${i.qty > 1 ? `${i.qty}× ` : ""}${i.name}`).join(", ");
  const paymentAttention = o.payment_status === "receipt_uploaded";

  return (
    <article className={cn("rounded-2xl border bg-background p-3 shadow-xs", o.status === "new" && "border-primary/50")}>
      <Link href={`/admin/pedidos/${o.id}`} className="block space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 font-mono text-sm font-semibold">{o.code}</span>
          <span
            className={cn(
              "truncate rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
              late ? "bg-destructive text-white" : isToday ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
          >
            {relativeDay(o.scheduled_date, today)} {formatTime(o.slot_start)}–{formatTime(o.slot_end)}
          </span>
        </div>
        <p className="font-medium">{o.customer_name}</p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{items}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            {o.fulfillment === "pickup" ? <Store className="size-3.5" /> : <Truck className="size-3.5" />}
            {o.fulfillment === "pickup" ? "Retira" : "Envío"}
          </span>
          <span className={cn("inline-flex items-center gap-1", paymentAttention && "font-medium text-amber-700")}>
            <CreditCard className="size-3.5" />
            {formatARS(o.total)} · {o.payment_method === "cash" ? "efectivo" : PAYMENT_STATUS_LABEL[o.payment_status].toLowerCase()}
          </span>
          {o.card_message && (
            <span className="inline-flex items-center gap-1">
              <MessageSquareText className="size-3.5" /> tarjeta
            </span>
          )}
        </div>
      </Link>
      {step && (
        <Button className="mt-3 w-full" size="lg" variant={o.status === "new" ? "default" : "outline"} disabled={busy} onClick={() => onAdvance(step.to)}>
          {busy && <Loader2 className="animate-spin" />} {step.label}
        </Button>
      )}
    </article>
  );
}
