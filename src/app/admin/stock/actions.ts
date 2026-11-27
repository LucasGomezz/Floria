"use server";

import { refresh } from "next/cache";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { quickFlowerSchema, stockUpdateSchema, type StockUpdate } from "@/lib/validation/catalog";

export type StockRowResult = { flower_id: string; qty_loaded: number; qty_available: number; price: number };

/**
 * +/-, cantidad escrita o precio del día de una flor. La función de Postgres
 * verifica que la flor sea de una florería del usuario y bloquea la fila.
 */
export async function updateStock(
  input: StockUpdate,
): Promise<{ ok: true; row: StockRowResult } | { ok: false; error: string }> {
  await requireMember();
  const parsed = stockUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("update_today_stock", {
    p_flower_id: parsed.data.flower_id,
    p_delta: parsed.data.delta,
    p_available: parsed.data.available,
    p_price: parsed.data.price,
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return { ok: true, row: data as StockRowResult };
}

/** Trae lo que sobró del último día cargado para las flores que todavía no tienen stock hoy. */
export async function copyYesterday(): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const { florist } = await requireMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_stock_from_previous", { p_florist_id: florist.id });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, count: data ?? 0 };
}

/** Alta rápida de una flor desde la pantalla de stock (con la cantidad de hoy). */
export async function createQuickFlower(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsed = quickFlowerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { qty, ...flower } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("flowers")
    .insert({ ...flower, active: true, florist_id: florist.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: dbErrorMessage(error) };

  if (qty > 0) {
    const { error: stockError } = await supabase.rpc("update_today_stock", { p_flower_id: data.id, p_available: qty });
    if (stockError) return { ok: false, error: dbErrorMessage(stockError) };
  }

  refresh();
  return { ok: true, id: data.id, message: `${flower.name} agregada` };
}
