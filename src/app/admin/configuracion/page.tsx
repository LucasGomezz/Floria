import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StoreProfileForm } from "./store-profile-form";

export const metadata = { title: "Tienda" };

export default function StoreSettingsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <StoreSettingsContent />
    </Suspense>
  );
}

async function StoreSettingsContent() {
  const { florist } = await requireOwner();
  const supabase = await createClient();
  const [{ data: f }, { data: s }] = await Promise.all([
    supabase
      .from("florists")
      .select("name, slug, description, primary_color, logo_url, address, city, maps_url, phone, whatsapp, email, socials")
      .eq("id", florist.id)
      .single(),
    supabase.from("florist_settings").select("welcome_message").eq("florist_id", florist.id).single(),
  ]);
  if (!f) return null;
  const socials = (f.socials ?? {}) as { instagram?: string; facebook?: string; website?: string };

  return (
    <StoreProfileForm
      floristId={florist.id}
      defaults={{ ...f, welcome_message: s?.welcome_message ?? null, ...socials }}
    />
  );
}
