import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BouquetForm } from "../bouquet-form";
import { getRecipeFlowers } from "../data";

export const metadata = { title: "Editar ramo" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function EditBouquetPage(props: PageProps<"/admin/ramos/[id]">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <EditBouquetPageContent {...props} />
    </Suspense>
  );
}

async function EditBouquetPageContent({ params }: PageProps<"/admin/ramos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { florist } = await requireMember();
  const supabase = await createClient();
  const [{ data: bouquet }, flowers] = await Promise.all([
    supabase
      .from("bouquets")
      .select("id, name, description, photo_url, price, enabled_today, track_stock, active, sort, recipe:bouquet_recipe_items(flower_id, qty)")
      .eq("id", id)
      .eq("florist_id", florist.id)
      .maybeSingle(),
    getRecipeFlowers(florist.id),
  ]);
  if (!bouquet) notFound();

  return <BouquetForm floristId={florist.id} flowers={flowers} bouquet={bouquet} />;
}
