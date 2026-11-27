"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { flowerSchema } from "@/lib/validation/catalog";

const idSchema = z.guid();

/** Alta o edición de una flor (id vacío = nueva). */
export async function saveFlower(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsed = flowerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const rawId = formData.get("id");
  const supabase = await createClient();

  if (rawId) {
    const id = idSchema.safeParse(rawId);
    if (!id.success) return { ok: false, error: "Flor no encontrada" };
    const { error, count } = await supabase
      .from("flowers")
      .update(parsed.data, { count: "exact" })
      .eq("id", id.data)
      .eq("florist_id", florist.id);
    if (error) return { ok: false, error: dbErrorMessage(error) };
    if (!count) return { ok: false, error: "Flor no encontrada" };
    refresh();
    return { ok: true, id: id.data, message: "Cambios guardados" };
  }

  const { data, error } = await supabase
    .from("flowers")
    .insert({ ...parsed.data, florist_id: florist.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, id: data.id, message: `${parsed.data.name} agregada` };
}

/** Archivar / reactivar. No se borra: hay pedidos e historial de stock que la referencian. */
export async function setFlowerActive(id: string, active: boolean): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Flor no encontrada" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("flowers")
    .update({ active })
    .eq("id", parsedId.data)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: active ? "Flor reactivada" : "Flor archivada" };
}
