import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { OrderBoard, type BoardOrder } from "./board";

export const metadata = { title: "Pedidos" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}

async function OrdersContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();
  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: florist.id });

  // Abiertos: todos. Cerrados (entregados/cancelados): los de las últimas 48 h.
  const since = hoursAgo(48);
  const { data } = await supabase
    .from("orders")
    .select(
      "id, code, status, fulfillment, customer_name, scheduled_date, slot_start, slot_end, total, payment_method, payment_status, card_message, created_at, items:order_items(name, qty)",
    )
    .eq("florist_id", florist.id)
    .or(`status.not.in.(delivered,cancelled),updated_at.gte.${since}`)
    .order("scheduled_date")
    .order("slot_start")
    .order("created_at");

  return <OrderBoard orders={(data ?? []) as BoardOrder[]} today={today!} />;
}

/** Fuera del componente: es por request (la página ya es dinámica por la sesión). */
function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}
