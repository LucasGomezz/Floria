import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ClosuresEditor, HoursEditor, SlotsForm } from "./editors";

export const metadata = { title: "Horarios" };

export default function HoursPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <HoursContent />
    </Suspense>
  );
}

async function HoursContent() {
  const { florist } = await requireOwner();
  const supabase = await createClient();
  const { data: today } = await supabase.rpc("florist_today", { p_florist_id: florist.id });
  const [{ data: hours }, { data: settings }, { data: closures }] = await Promise.all([
    supabase.from("opening_hours").select("weekday, opens_at, closes_at").eq("florist_id", florist.id).order("weekday").order("opens_at"),
    supabase
      .from("florist_settings")
      .select("slot_minutes, slot_capacity, min_lead_minutes, max_days_ahead")
      .eq("florist_id", florist.id)
      .single(),
    supabase.from("closures").select("id, date, reason").eq("florist_id", florist.id).gte("date", today!).order("date"),
  ]);

  return (
    <div className="space-y-5">
      <HoursEditor initial={(hours ?? []).map((h) => ({ ...h, opens_at: h.opens_at.slice(0, 5), closes_at: h.closes_at.slice(0, 5) }))} />
      {settings && <SlotsForm defaults={settings} />}
      <ClosuresEditor closures={closures ?? []} today={today!} />
    </div>
  );
}
