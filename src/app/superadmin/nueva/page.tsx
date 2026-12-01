import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ListSkeleton } from "@/components/skeletons";
import { createClient } from "@/lib/supabase/server";
import { NewFloristForm } from "./form";

export const metadata = { title: "Nueva florería" };

export default function NewFloristPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/superadmin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Florerías
      </Link>
      <div>
        <h1 className="text-3xl">Nueva florería</h1>
        <p className="text-sm text-muted-foreground">
          Se crea activa y en prueba por 30 días. A la persona dueña le llega un email para elegir su contraseña.
        </p>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <NewFloristContent />
      </Suspense>
    </div>
  );
}

async function NewFloristContent() {
  const supabase = await createClient();
  const { data: plans, error } = await supabase
    .from("plans")
    .select("id, name, price_monthly")
    .eq("active", true)
    .order("price_monthly");
  if (error) throw error;
  return <NewFloristForm plans={plans} />;
}
