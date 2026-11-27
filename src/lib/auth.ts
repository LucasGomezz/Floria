import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_FLORIST_COOKIE } from "@/lib/config";
import type { Database } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["member_role"];

export type MembershipWithFlorist = {
  role: Role;
  florist: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    primary_color: string;
    status: Database["public"]["Enums"]["florist_status"];
  };
};

/** Usuario autenticado (validado contra Supabase Auth) o null. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export const getMemberships = cache(async (): Promise<MembershipWithFlorist[]> => {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("memberships")
    .select("role, florist:florists!inner(id, name, slug, logo_url, primary_color, status)")
    .eq("user_id", user.id)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as MembershipWithFlorist[];
});

export const isSuperAdmin = cache(async () => {
  const user = await getUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return Boolean(data);
});

/**
 * Exige un usuario miembro de alguna florería y devuelve la florería activa
 * (elegida por cookie si pertenece a más de una).
 */
export const requireMember = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");

  const memberships = await getMemberships();
  if (memberships.length === 0) {
    if (await isSuperAdmin()) redirect("/superadmin");
    redirect("/login?error=sin-floreria");
  }

  const preferred = (await cookies()).get(ACTIVE_FLORIST_COOKIE)?.value;
  const active = memberships.find((m) => m.florist.id === preferred) ?? memberships[0];

  return {
    user,
    memberships,
    florist: active.florist,
    role: active.role,
    isOwner: active.role === "owner",
  };
});

/** Exige rol owner en la florería activa (configuración, equipo, facturación). */
export async function requireOwner() {
  const ctx = await requireMember();
  if (!ctx.isOwner) redirect("/admin?error=solo-duenos");
  return ctx;
}

export async function requireSuperAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/superadmin");
  if (!(await isSuperAdmin())) redirect("/admin");
  return { user };
}
