import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { BouquetForm } from "../bouquet-form";
import { getRecipeFlowers } from "../data";

export const metadata = { title: "Nuevo ramo" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function NewBouquetPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <NewBouquetPageContent />
    </Suspense>
  );
}

async function NewBouquetPageContent() {
  const { florist } = await requireMember();
  const flowers = await getRecipeFlowers(florist.id);
  return <BouquetForm floristId={florist.id} flowers={flowers} />;
}
