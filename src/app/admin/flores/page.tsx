import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FlowerList, type FlowerItem } from "./flower-list";

export const metadata = { title: "Flores" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function FlowersPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <FlowersPageContent />
    </Suspense>
  );
}

async function FlowersPageContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();

  const [{ data: flowers }, { data: recipes }] = await Promise.all([
    supabase
      .from("flowers")
      .select("id, name, color_name, color_hex, photo_url, base_price, active")
      .eq("florist_id", florist.id)
      .order("name"),
    supabase.from("bouquet_recipe_items").select("flower_id").eq("florist_id", florist.id),
  ]);

  const usage = new Map<string, number>();
  for (const r of recipes ?? []) usage.set(r.flower_id, (usage.get(r.flower_id) ?? 0) + 1);

  const items: FlowerItem[] = (flowers ?? []).map((f) => ({ ...f, bouquets: usage.get(f.id) ?? 0 }));
  return <FlowerList floristId={florist.id} flowers={items} />;
}
