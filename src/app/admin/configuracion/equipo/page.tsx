import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { staffSlots } from "./slots";
import { TeamManager } from "./team";

export const metadata = { title: "Equipo" };

export default function TeamPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <TeamContent />
    </Suspense>
  );
}

async function TeamContent() {
  const { florist, user } = await requireOwner();
  const supabase = await createClient();
  const [{ data: team, error }, slots] = await Promise.all([
    supabase.rpc("get_team", { p_florist_id: florist.id }),
    staffSlots(florist.id),
  ]);
  if (error) throw error;

  return <TeamManager members={team} me={user.id} slots={slots} />;
}
