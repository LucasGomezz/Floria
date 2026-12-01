import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { OrderSettingsForm } from "./form";

export const metadata = { title: "Pedidos y pago" };

export default function OrderSettingsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { florist } = await requireOwner();
  const supabase = await createClient();
  const { data: s } = await supabase
    .from("florist_settings")
    .select("min_flowers, max_flowers, min_order_amount, payment_methods, transfer_alias, transfer_cbu, transfer_holder, pickup_instructions")
    .eq("florist_id", florist.id)
    .single();
  return s ? <OrderSettingsForm defaults={s} /> : null;
}
