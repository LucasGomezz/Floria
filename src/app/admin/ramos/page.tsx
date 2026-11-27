import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BouquetCard, type BouquetSummary } from "./bouquet-card";

export const metadata = { title: "Ramos" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function BouquetsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <BouquetsPageContent />
    </Suspense>
  );
}

async function BouquetsPageContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();

  // get_bouquets_today trae solo los activos con la disponibilidad de hoy; los archivados aparte.
  const [{ data: today }, { data: archived }] = await Promise.all([
    supabase.rpc("get_bouquets_today", { p_florist_id: florist.id }),
    supabase
      .from("bouquets")
      .select("id, name, photo_url, price")
      .eq("florist_id", florist.id)
      .eq("active", false)
      .order("name"),
  ]);

  const items: BouquetSummary[] = (today ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    photo_url: b.photo_url,
    price: b.price,
    enabled_today: b.enabled_today,
    available: b.available,
    max_qty: b.max_qty,
    recipe: b.recipe as BouquetSummary["recipe"],
  }));

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Ramos</h1>
          <p className="text-sm text-muted-foreground">Los ramos armados que ofrecés en la tienda.</p>
        </div>
        <Link href="/admin/ramos/nuevo" className={buttonVariants()}>
          <Plus /> Nuevo ramo
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-background p-10 text-center">
          <p className="font-heading text-xl">Todavía no hay ramos</p>
          <p className="mt-1 text-sm text-muted-foreground">Creá uno con su receta y aparece en “Disponibles hoy”.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((b) => (
            <li key={b.id}>
              <BouquetCard bouquet={b} />
            </li>
          ))}
        </ul>
      )}

      {(archived ?? []).length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm text-muted-foreground">Archivados ({archived!.length})</summary>
          <ul className="mt-3 divide-y rounded-2xl border bg-background">
            {archived!.map((b) => (
              <li key={b.id}>
                <Link href={`/admin/ramos/${b.id}`} className="flex justify-between p-3 text-sm hover:bg-muted/50">
                  <span>{b.name}</span>
                  <span className="text-muted-foreground">Reactivar →</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
