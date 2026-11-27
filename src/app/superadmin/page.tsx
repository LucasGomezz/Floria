import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Florerías" };

const SUBSCRIPTION: Record<string, string> = {
  trialing: "Prueba", active: "Al día", past_due: "Pago vencido", canceled: "Cancelada",
};

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function SuperAdminHome() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <SuperAdminHomeContent />
    </Suspense>
  );
}

async function SuperAdminHomeContent() {
  const supabase = await createClient();
  const { data: florists, error } = await supabase
    .from("florists")
    .select("id, name, slug, status, subscription_status, last_activity_at, created_at, plan:plans(name), orders(count)")
    .order("created_at");
  if (error) throw error;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="text-3xl">Florerías</h1>
        <p className="text-sm text-muted-foreground">{florists.length} en total</p>
      </div>
      <div className="grid gap-3">
        {florists.map((f) => (
          <Card key={f.id}>
            <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
              <div className="min-w-48 flex-1">
                <p className="font-medium">{f.name}</p>
                <Link href={`/${f.slug}`} className="text-sm text-muted-foreground hover:underline">/{f.slug}</Link>
              </div>
              <Badge variant={f.status === "active" ? "secondary" : "destructive"}>
                {f.status === "active" ? "Activa" : "Suspendida"}
              </Badge>
              <p className="text-sm">{f.plan?.name ?? "Sin plan"} · {SUBSCRIPTION[f.subscription_status]}</p>
              <p className="text-sm tabular-nums">{f.orders[0]?.count ?? 0} pedidos</p>
              <p className="text-sm text-muted-foreground">
                {f.last_activity_at
                  ? `Última actividad ${new Date(f.last_activity_at).toLocaleDateString("es-AR")}`
                  : "Sin actividad"}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Fase 1: listado. El alta, la suspensión y los planes llegan en la fase 6.</p>
    </div>
  );
}
