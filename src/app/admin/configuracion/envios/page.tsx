import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DeliverySettings } from "./delivery-settings";

export const metadata = { title: "Envíos" };

export default function DeliveryPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { florist } = await requireOwner();
  const supabase = await createClient();
  const [{ data: s }, { data: zones }] = await Promise.all([
    supabase.from("florist_settings").select("delivery_enabled").eq("florist_id", florist.id).single(),
    supabase.from("delivery_zones").select("id, name, cost, active").eq("florist_id", florist.id).order("sort").order("name"),
  ]);
  return <DeliverySettings enabled={s?.delivery_enabled ?? false} zones={zones ?? []} />;
}
