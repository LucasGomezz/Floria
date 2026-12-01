"use server";

import { after } from "next/server";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { inviteOrFindUser, notifyAdded, resendInvite } from "@/lib/invitations";
import { storeTag } from "@/lib/tenant";
import { newFloristSchema, subscriptionSchema } from "@/lib/validation/platform";

/*
 * Acciones de la plataforma. requireSuperAdmin() en el servidor + RLS / funciones
 * que vuelven a chequear private.is_super_admin(): nunca se confía solo en la UI.
 */

export async function createFlorist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSuperAdmin();
  const parsed = newFloristSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;

  // El link se chequea antes de invitar, para no mandar un email por una florería que no se crea.
  const supabase = await createClient();
  const { data: taken } = await supabase.from("florists").select("id").eq("slug", d.slug).maybeSingle();
  if (taken) return { ok: false, error: "Revisá los campos marcados", fieldErrors: { slug: "Ese link ya lo usa otra florería" } };

  const invite = await inviteOrFindUser({ email: d.owner_email, fullName: d.owner_name, floristName: d.name });
  if (!invite.ok) return { ok: false, error: invite.error, fieldErrors: { owner_email: invite.error } };

  const { data: id, error } = await supabase.rpc("admin_create_florist", {
    p_name: d.name,
    p_slug: d.slug,
    p_prefix: d.order_prefix,
    p_color: d.primary_color,
    p_plan_id: d.plan_id,
    p_owner_id: invite.userId,
  });
  if (error) {
    const message = dbErrorMessage(error);
    return { ok: false, error: message, fieldErrors: error.hint === "slug_taken" ? { slug: message } : undefined };
  }

  if (invite.kind === "existing") {
    after(() => notifyAdded({ email: d.owner_email, floristName: d.name, role: "owner" }));
  }
  updateTag(storeTag(d.slug)); // por si alguien visitó el link antes y quedó cacheado "no existe"
  refresh();
  return {
    ok: true,
    id,
    message:
      invite.kind === "invited"
        ? `Listo. Le mandamos la invitación a ${d.owner_email}.`
        : `Listo. ${d.owner_email} ya tenía cuenta: le avisamos por email.`,
  };
}

async function floristById(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("florists").select("slug, name").eq("id", id).maybeSingle();
  return data;
}

export async function setFloristStatus(id: string, status: "active" | "suspended"): Promise<ActionState> {
  await requireSuperAdmin();
  if (!z.guid().safeParse(id).success || !["active", "suspended"].includes(status)) {
    return { ok: false, error: "Florería no encontrada" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("florists").update({ status }).eq("id", id).select("slug").maybeSingle();
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!data) return { ok: false, error: "Florería no encontrada" };

  updateTag(storeTag(data.slug));
  refresh();
  return { ok: true, message: status === "active" ? "Florería activada: la tienda vuelve a recibir pedidos" : "Florería suspendida: la tienda ya no recibe pedidos" };
}

export async function saveSubscription(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSuperAdmin();
  const id = z.guid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Florería no encontrada" };
  const parsed = subscriptionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { trial_ends_at, ...rest } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("florists")
    .update({
      ...rest,
      // La prueba vence al final del día elegido, hora de Argentina.
      trial_ends_at: trial_ends_at ? `${trial_ends_at}T23:59:59-03:00` : null,
    })
    .eq("id", id.data);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: "Plan y suscripción guardados" };
}

export async function resendFloristInvite(floristId: string, userId: string): Promise<ActionState> {
  await requireSuperAdmin();
  if (!z.guid().safeParse(floristId).success || !z.guid().safeParse(userId).success) {
    return { ok: false, error: "No encontrado" };
  }
  const florist = await floristById(floristId);
  if (!florist) return { ok: false, error: "Florería no encontrada" };
  const supabase = await createClient();
  const { data: member } = await supabase
    .from("memberships")
    .select("id")
    .eq("florist_id", floristId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) return { ok: false, error: "Esa persona no es parte de la florería" };
  const res = await resendInvite(userId, florist.name);
  if (!res.ok) return { ok: false, error: res.error ?? "No pudimos reenviar la invitación" };
  return { ok: true, message: "Invitación reenviada" };
}
