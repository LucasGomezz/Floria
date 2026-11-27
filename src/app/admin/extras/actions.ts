"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { extraSchema } from "@/lib/validation/catalog";

const idSchema = z.guid();

export async function saveExtra(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsed = extraSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const rawId = formData.get("id");
  const supabase = await createClient();

  if (rawId) {
    const id = idSchema.safeParse(rawId);
    if (!id.success) return { ok: false, error: "Extra no encontrado" };
    const { error, count } = await supabase
      .from("extras")
      .update(parsed.data, { count: "exact" })
      .eq("id", id.data)
      .eq("florist_id", florist.id);
    if (error) return { ok: false, error: dbErrorMessage(error) };
    if (!count) return { ok: false, error: "Extra no encontrado" };
    refresh();
    return { ok: true, message: "Cambios guardados" };
  }

  const { error } = await supabase.from("extras").insert({ ...parsed.data, florist_id: florist.id });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: `${parsed.data.name} agregado` };
}

export async function setExtraActive(id: string, active: boolean): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Extra no encontrado" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("extras")
    .update({ active: z.boolean().parse(active) })
    .eq("id", parsedId.data)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: active ? "Extra reactivado" : "Extra archivado" };
}
