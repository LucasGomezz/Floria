import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatARS } from "@/lib/format";

export const metadata = { title: "Hoy" };

const LOW_STOCK = 5;

export default async function AdminHome() {
  const { florist } = await requireMember();
  const supabase = await createClient();

  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: florist.id });

  const [{ data: orders }, { data: stock }] = await Promise.all([
    supabase.from("orders").select("status, total, scheduled_date, created_at").eq("florist_id", florist.id),
    supabase
      .from("daily_stock")
      .select("qty_available, flower:flowers!inner(name, color_name)")
      .eq("florist_id", florist.id)
      .eq("date", today!)
      .order("qty_available"),
  ]);

  const all = orders ?? [];
  const pending = all.filter((o) => o.status === "new").length;
  const forToday = all.filter((o) => o.scheduled_date === today && o.status !== "cancelled").length;
  const ready = all.filter((o) => o.status === "ready" || o.status === "out_for_delivery").length;
  const salesToday = all
    .filter((o) => o.status !== "cancelled" && o.created_at.slice(0, 10) === today)
    .reduce((sum, o) => sum + o.total, 0);
  const lowStock = (stock ?? []).filter((s) => s.qty_available <= LOW_STOCK);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Hoy</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Nuevos sin confirmar" value={pending} highlight={pending > 0} />
        <Stat label="Para entregar hoy" value={forToday} />
        <Stat label="Listos / en camino" value={ready} />
        <Stat label="Ventas de hoy" value={formatARS(salesToday)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4 text-amber-600" /> Flores con stock bajo
          </CardTitle>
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

      <p className="text-sm text-muted-foreground">
        Fase 1: panel base. En la fase 2 se suman la carga de stock, las flores, los ramos y los extras.
      </p>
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
