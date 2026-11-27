import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ExtraList } from "./extra-list";

export const metadata = { title: "Extras" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function ExtrasPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ExtrasPageContent />
    </Suspense>
  );
}

async function ExtrasPageContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();
  const { data: extras } = await supabase
    .from("extras")
    .select("id, name, category, description, price, stock, photo_url, active")
    .eq("florist_id", florist.id)
    .order("category")
    .order("name");

  return <ExtraList floristId={florist.id} extras={extras ?? []} />;
}
