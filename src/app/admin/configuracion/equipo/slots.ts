import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Cupo de staff según el plan: null = sin límite. */
export async function staffSlots(floristId: string) {
  const supabase = await createClient();
  const [{ data: florist }, { count }] = await Promise.all([
    supabase.from("florists").select("plan:plans(name, limits)").eq("id", floristId).single(),
    supabase.from("memberships").select("id", { count: "exact", head: true }).eq("florist_id", floristId).eq("role", "staff"),
  ]);
  const raw = (florist?.plan?.limits as { max_staff?: number | null } | null)?.max_staff;
  return { plan: florist?.plan?.name ?? null, limit: typeof raw === "number" ? raw : null, used: count ?? 0 };
}

export const limitMessage = (limit: number) =>
  limit === 0
    ? "Tu plan no incluye personas en el equipo"
    : limit === 1
      ? "Tu plan permite 1 persona en el equipo"
      : `Tu plan permite hasta ${limit} personas en el equipo`;
