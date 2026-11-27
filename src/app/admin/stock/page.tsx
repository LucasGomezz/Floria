import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateLong } from "@/lib/format";
import { StockBoard, type StockRow } from "./stock-board";

export const metadata = { title: "Stock de hoy" };

// Suspense dentro de la página: la navegación entre secciones del panel muestra el
// placeholder al instante (el layout ya montado no cubre este caso).
export default function StockPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <StockPageContent />
    </Suspense>
  );
}

async function StockPageContent() {
  const { florist } = await requireMember();
  const supabase = await createClient();
  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: florist.id });

  const [{ data: flowers }, { data: stock }, { count: previousCount }] = await Promise.all([
    supabase
      .from("flowers")
      .select("id, name, color_name, color_hex, photo_url, base_price")
      .eq("florist_id", florist.id)
      .eq("active", true)
      .order("sort")
      .order("name"),
    supabase
      .from("daily_stock")
      .select("flower_id, qty_loaded, qty_available, price")
      .eq("florist_id", florist.id)
      .eq("date", today!),
    supabase
      .from("daily_stock")
      .select("id", { count: "exact", head: true })
      .eq("florist_id", florist.id)
      .lt("date", today!),
  ]);

  const byFlower = new Map((stock ?? []).map((s) => [s.flower_id, s]));
  const rows: StockRow[] = (flowers ?? []).map((f) => {
    const s = byFlower.get(f.id);
    return {
      ...f,
      loaded: s?.qty_loaded ?? 0,
      available: s?.qty_available ?? 0,
      price: s?.price ?? f.base_price,
      loadedToday: Boolean(s),
    };
  });

  const missingToday = rows.filter((r) => !r.loadedToday).length;

  return (
    <StockBoard
      key={today}
      floristId={florist.id}
      dateLabel={formatDateLong(today!)}
      initialRows={rows}
      canCopyYesterday={missingToday > 0 && (previousCount ?? 0) > 0}
    />
  );
}
