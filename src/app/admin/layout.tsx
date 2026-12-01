import { Suspense } from "react";
import Link from "next/link";
import { LogOut, Settings, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { brandStyle } from "@/lib/theme";
import { signOut } from "@/app/login/actions";
import { switchFlorist } from "./actions";
import { AdminBottomNav, AdminTabs } from "@/components/admin/admin-nav";
import { OrdersLive } from "@/components/admin/orders-live";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: { default: "Panel", template: "%s · Panel" } };

// La sesión se lee dentro del Suspense (Cache Components): el shell carga al instante.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const { florist, role, memberships } = await requireMember();
  const supabase = await createClient();
  const { count: newOrders } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("florist_id", florist.id)
    .eq("status", "new");

  return (
    <div style={brandStyle(florist.primary_color)} className="flex min-h-full flex-1 flex-col bg-muted/40">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-lg text-primary-foreground">
            {florist.name.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            {memberships.length > 1 ? (
              <form action={switchFlorist} className="flex items-center gap-2">
                <select
                  name="florist_id"
                  defaultValue={florist.id}
                  className="max-w-full truncate bg-transparent font-heading text-lg outline-none"
                  aria-label="Cambiar de florería"
                >
                  {memberships.map((m) => (
                    <option key={m.florist.id} value={m.florist.id}>{m.florist.name}</option>
                  ))}
                </select>
                <Button type="submit" size="sm" variant="ghost">Cambiar</Button>
              </form>
            ) : (
              <p className="truncate font-heading text-lg leading-tight">{florist.name}</p>
            )}
            <Badge variant="secondary" className="mt-0.5">{role === "owner" ? "Dueño/a" : "Equipo"}</Badge>
          </div>
          {role === "owner" && (
            <Link href="/admin/configuracion" aria-label="Configuración" className="rounded-full p-2.5 text-muted-foreground hover:bg-muted">
              <Settings className="size-5" />
            </Link>
          )}
          <Link href={`/${florist.slug}`} target="_blank" aria-label="Ver mi tienda" className="rounded-full p-2.5 text-muted-foreground hover:bg-muted">
            <Store className="size-5" />
          </Link>
          <form action={signOut}>
            <button type="submit" aria-label="Salir" className="rounded-full p-2.5 text-muted-foreground hover:bg-muted">
              <LogOut className="size-5" />
            </button>
          </form>
        </div>
        <AdminTabs newOrders={newOrders ?? 0} />
      </header>
      {florist.status === "suspended" && (
        <div role="status" className="border-b border-destructive/20 bg-destructive/10 px-4 py-3 text-center text-sm text-destructive">
          Tu florería está suspendida: la tienda muestra “No disponible” y no recibe pedidos. Escribinos para reactivarla.
        </div>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:pb-10">{children}</main>
      <AdminBottomNav newOrders={newOrders ?? 0} />
      <OrdersLive floristId={florist.id} />
    </div>
  );
}
