import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatARS, formatTime } from "@/lib/format";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/orders";
import { cn } from "@/lib/utils";

export const metadata = { title: "Hoy" };

const LOW_STOCK = 5;

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function AdminHome() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <AdminHomeContent />
    </Suspense>
  );
}

async function AdminHomeContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();

  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: florist.id });

  const [{ data: orders }, { data: stock }, { data: tz }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, code, customer_name, status, total, scheduled_date, slot_start, slot_end, created_at")
      .eq("florist_id", florist.id)
      .order("slot_start"),
    supabase
      .from("daily_stock")
      .select("qty_available, flower:flowers!inner(name, color_name)")
      .eq("florist_id", florist.id)
      .eq("date", today!)
      .order("qty_available"),
    supabase.from("florists").select("timezone").eq("id", florist.id).single(),
  ]);
  // Fecha local de la florería (created_at viene en UTC)
  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: tz?.timezone ?? "America/Argentina/Buenos_Aires" });

  const all = orders ?? [];
  const pending = all.filter((o) => o.status === "new").length;
  const forToday = all.filter((o) => o.scheduled_date === today && o.status !== "cancelled").length;
  const ready = all.filter((o) => o.status === "ready" || o.status === "out_for_delivery").length;
  const salesToday = all
    .filter((o) => o.status !== "cancelled" && localDate.format(new Date(o.created_at)) === today)
    .reduce((sum, o) => sum + o.total, 0);
  const lowStock = (stock ?? []).filter((s) => s.qty_available <= LOW_STOCK);
  const todayOrders = all.filter((o) => o.scheduled_date === today && o.status !== "cancelled" && o.status !== "delivered");

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Hoy</h1>

      {(stock ?? []).length === 0 && (
        <Link
          href="/admin/stock"
          className="flex items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-primary-foreground shadow-sm"
        >
          <span>
            <span className="block font-heading text-lg">Todavía no cargaste el stock de hoy</span>
            <span className="text-sm opacity-90">Sin stock, la tienda muestra los ramos como agotados.</span>
          </span>
          <ArrowRight className="size-5 shrink-0" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Nuevos sin confirmar" value={pending} highlight={pending > 0} />
        <Stat label="Para entregar hoy" value={forToday} />
        <Stat label="Listos / en camino" value={ready} />
        <Stat label="Ventas de hoy" value={formatARS(salesToday)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Para entregar hoy</CardTitle>
          <CardAction>
            <Link href="/admin/pedidos" className="text-sm text-primary hover:underline">Ver todos</Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {todayOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay pedidos pendientes para hoy.</p>
          ) : (
            <ul className="divide-y">
              {todayOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/pedidos/${o.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-muted/50">
                    <span className="w-24 shrink-0 tabular-nums text-muted-foreground">
                      {formatTime(o.slot_start)}–{formatTime(o.slot_end)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-mono font-medium">{o.code}</span> · {o.customer_name}
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs", STATUS_TONE[o.status])}>{STATUS_LABEL[o.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4 text-amber-600" /> Flores con stock bajo
          </CardTitle>
          <CardAction>
            <Link href="/admin/stock" className="text-sm text-primary hover:underline">Cargar stock</Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todo bien por ahora.</p>
          ) : (
            <ul className="divide-y">
              {lowStock.map((s, i) => (
                <li key={i} className="flex justify-between py-2 text-sm">
                  <span>{s.flower.name} {s.flower.color_name}</span>
                  <span className={s.qty_available === 0 ? "font-medium text-destructive" : "text-muted-foreground"}>
                    {s.qty_available === 0 ? "Agotada" : `Quedan ${s.qty_available}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <Card className={highlight ? "ring-2 ring-primary" : undefined}>
      <CardContent className="space-y-1 py-4">
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
