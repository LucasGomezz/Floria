import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Mail } from "lucide-react";
import { ListSkeleton } from "@/components/skeletons";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { formatARS } from "@/lib/format";
import { readableForeground } from "@/lib/theme";
import { SUBSCRIPTION_LABEL } from "@/lib/validation/platform";
import { relativeActivity } from "./format";

export const metadata = { title: "Florerías" };

const FILTERS = {
  todas: "Todas",
  activas: "Activas",
  prueba: "En prueba",
  vencidas: "Pago vencido",
  suspendidas: "Suspendidas",
} as const;
type Filter = keyof typeof FILTERS;

// Suspense dentro de la página: la navegación entre secciones muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function SuperAdminHome(props: PageProps<"/superadmin">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <SuperAdminHomeContent {...props} />
    </Suspense>
  );
}

async function SuperAdminHomeContent({ searchParams }: PageProps<"/superadmin">) {
  const raw = (await searchParams).filtro;
  const filter: Filter = typeof raw === "string" && raw in FILTERS ? (raw as Filter) : "todas";

  const supabase = await createClient();
  const { data: florists, error } = await supabase.rpc("admin_florists");
  if (error) throw error;

  const active = florists.filter((f) => f.status === "active");
  const totals = {
    active: active.length,
    trialing: active.filter((f) => f.subscription_status === "trialing").length,
    orders30: florists.reduce((n, f) => n + f.orders_30d, 0),
    revenue30: florists.reduce((n, f) => n + f.revenue_30d, 0),
  };
  const shown = florists.filter((f) => {
    switch (filter) {
      case "activas": return f.status === "active";
      case "prueba": return f.subscription_status === "trialing";
      case "vencidas": return f.subscription_status === "past_due";
      case "suspendidas": return f.status === "suspended";
      default: return true;
    }
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Florerías</h1>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Activas", `${totals.active} de ${florists.length}`],
          ["En prueba", String(totals.trialing)],
          ["Pedidos · 30 días", String(totals.orders30)],
          ["Vendido · 30 días", formatARS(totals.revenue30)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-background p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-2xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filtrar florerías">
        {(Object.keys(FILTERS) as Filter[]).map((k) => (
          <Link
            key={k}
            href={k === "todas" ? "/superadmin" : `/superadmin?filtro=${k}`}
            aria-current={filter === k ? "page" : undefined}
            className={
              filter === k
                ? "shrink-0 rounded-full border border-primary bg-primary px-4 py-2 text-sm text-primary-foreground"
                : "shrink-0 rounded-full border bg-background px-4 py-2 text-sm hover:bg-muted"
            }
          >
            {FILTERS[k]}
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-background p-8 text-center text-muted-foreground">
          No hay florerías con ese filtro.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-background">
          {shown.map((f) => (
            <li key={f.id}>
              <Link href={`/superadmin/${f.id}`} className="flex items-center gap-4 p-4 hover:bg-muted/50">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full font-heading text-lg"
                  style={{ backgroundColor: f.primary_color, color: readableForeground(f.primary_color) }}
                >
                  {f.name.charAt(0)}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium">{f.name}</p>
                    {f.status === "suspended" && <Badge variant="destructive">Suspendida</Badge>}
                    <Badge variant={f.subscription_status === "past_due" ? "destructive" : "secondary"}>
                      {f.plan_name ?? "Sin plan"} · {SUBSCRIPTION_LABEL[f.subscription_status]}
                    </Badge>
                  </div>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span>/{f.slug}</span>
                    <span className="tabular-nums sm:hidden">{f.orders_30d} pedidos en 30 días</span>
                    {f.owner_email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3.5" /> {f.owner_email}
                        {f.owner_pending && <span className="text-amber-700">(invitación pendiente)</span>}
                      </span>
                    )}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right text-sm sm:block">
                  <p className="tabular-nums">{f.orders_30d} pedidos · {formatARS(f.revenue_30d)}</p>
                  <p className="text-muted-foreground">{relativeActivity(f.last_activity_at)}</p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
