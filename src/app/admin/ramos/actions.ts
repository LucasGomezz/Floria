"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { bouquetSchema, type BouquetInput } from "@/lib/validation/catalog";

const idSchema = z.guid();

/** Alta/edición de un ramo y su receta en una sola transacción (save_bouquet). */
export async function saveBouquet(input: BouquetInput): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsed = bouquetSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { id, recipe, ...bouquet } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_bouquet", {
    p_florist_id: florist.id,
    p_id: id ?? undefined,
    p_bouquet: bouquet,
    p_recipe: recipe,
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  redirect("/admin/ramos");
}

async function updateBouquet(id: string, patch: { enabled_today?: boolean; active?: boolean }): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Ramo no encontrado" };

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("bouquets")
    .update(patch, { count: "exact" })
    .eq("id", parsedId.data)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!count) return { ok: false, error: "Ramo no encontrado" };
  refresh();
  return { ok: true };
}

/** Switch "Disponible hoy" (lo usa el equipo a diario). */
export async function setBouquetEnabledToday(id: string, enabled: boolean) {
  return updateBouquet(id, { enabled_today: z.boolean().parse(enabled) });
}

/** Archivar / reactivar: archivado no aparece en la tienda. */
export async function setBouquetActive(id: string, active: boolean) {
  const res = await updateBouquet(id, { active: z.boolean().parse(active) });
  if (res?.ok) redirect("/admin/ramos");
  return res;
}
