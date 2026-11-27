import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { RecipeFlower } from "./bouquet-form";

/** Flores activas con el stock de hoy, para el editor de recetas. */
export async function getRecipeFlowers(floristId: string): Promise<RecipeFlower[]> {
  const supabase = await createClient();
  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: floristId });
  const [{ data: flowers }, { data: stock }] = await Promise.all([
    supabase
      .from("flowers")
      .select("id, name, color_name, color_hex, base_price, active")
      .eq("florist_id", floristId)
      .order("name"),
    supabase.from("daily_stock").select("flower_id, qty_available").eq("florist_id", floristId).eq("date", today!),
  ]);
  const byFlower = new Map((stock ?? []).map((s) => [s.flower_id, s.qty_available]));
  return (flowers ?? []).map((f) => ({ ...f, available: byFlower.get(f.id) ?? 0 }));
}
