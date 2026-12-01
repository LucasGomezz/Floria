"use server";

import { after } from "next/server";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { inviteOrFindUser, notifyAdded, resendInvite } from "@/lib/invitations";
import { inviteMemberSchema, MEMBER_ROLES } from "@/lib/validation/platform";
import { limitMessage, staffSlots } from "./slots";

/*
 * Equipo de la florería (solo owner). Las memberships se escriben con el cliente
 * del usuario: RLS ("owner gestiona"), keep_one_owner y el límite del plan
 * (check_team_limit) siguen valiendo. La secret key solo se usa para invitar.
 */

export async function inviteMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist, user } = await requireOwner();
  const parsed = inviteMemberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { email, role } = parsed.data;

  if (email === user.email?.toLowerCase()) {
    return { ok: false, error: "Revisá los campos marcados", fieldErrors: { email: "Ese sos vos" } };
  }

  // Antes de invitar: que no esté ya y que entre en el plan (así no sale un email de más).
  const supabase = await createClient();
  const { data: team } = await supabase.rpc("get_team", { p_florist_id: florist.id });
  if (team?.some((m) => m.email.toLowerCase() === email)) {
    return { ok: false, error: "Revisá los campos marcados", fieldErrors: { email: "Ya es parte del equipo" } };
  }
  if (role === "staff") {
    const slots = await staffSlots(florist.id);
    if (slots.limit !== null && slots.used >= slots.limit) return { ok: false, error: limitMessage(slots.limit) };
  }

  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const invite = await inviteOrFindUser({
    email,
    floristName: florist.name,
    invitedBy: profile?.full_name ?? undefined,
  });
  if (!invite.ok) return { ok: false, error: invite.error, fieldErrors: { email: invite.error } };

  const { error } = await supabase.from("memberships").insert({ user_id: invite.userId, florist_id: florist.id, role });
  if (error) {
    return { ok: false, error: error.code === "23505" ? "Ya es parte del equipo" : dbErrorMessage(error) };
  }
  if (invite.kind === "existing") after(() => notifyAdded({ email, floristName: florist.name, role }));

  refresh();
  return {
    ok: true,
    message: invite.kind === "invited" ? `Le mandamos la invitación a ${email}` : `${email} ya tenía cuenta: lo sumamos y le avisamos`,
  };
}

async function ownMembership(id: string) {
  const { florist, user } = await requireOwner();
  if (!z.guid().safeParse(id).success) return { error: "No encontrado" } as const;
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("id, user_id, role")
    .eq("id", id)
    .eq("florist_id", florist.id)
    .maybeSingle();
  if (!data) return { error: "No encontrado" } as const;
  if (data.user_id === user.id) return { error: "No podés cambiar tu propio acceso. Pedíselo a otro dueño." } as const;
  return { florist, member: data, supabase } as const;
}

export async function changeMemberRole(id: string, role: string): Promise<ActionState> {
  const r = z.enum(MEMBER_ROLES).safeParse(role);
  if (!r.success) return { ok: false, error: "Rol inválido" };
  const ctx = await ownMembership(id);
  if ("error" in ctx) return { ok: false, error: ctx.error! };

  const { error } = await ctx.supabase.from("memberships").update({ role: r.data }).eq("id", id).eq("florist_id", ctx.florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: r.data === "owner" ? "Ahora es dueño/a" : "Ahora es parte del equipo" };
}

export async function removeMember(id: string): Promise<ActionState> {
  const ctx = await ownMembership(id);
  if ("error" in ctx) return { ok: false, error: ctx.error! };

  const { error } = await ctx.supabase.from("memberships").delete().eq("id", id).eq("florist_id", ctx.florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: "Ya no tiene acceso a la florería" };
}

export async function resendMemberInvite(id: string): Promise<ActionState> {
  const ctx = await ownMembership(id);
  if ("error" in ctx) return { ok: false, error: ctx.error! };
  const res = await resendInvite(ctx.member.user_id, ctx.florist.name);
  if (!res.ok) return { ok: false, error: res.error ?? "No pudimos reenviar la invitación" };
  return { ok: true, message: "Invitación reenviada" };
}
