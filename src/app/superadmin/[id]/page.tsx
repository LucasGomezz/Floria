import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { ListSkeleton } from "@/components/skeletons";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { formatARS } from "@/lib/format";
import { readableForeground } from "@/lib/theme";
import { ROLE_LABEL } from "@/lib/validation/platform";
import { formatDate, relativeActivity, toDateInput } from "../format";
import { ResendInviteButton, StatusControl, SubscriptionForm } from "./controls";

export const metadata = { title: "Florería" };

export default function FloristDetailPage(props: PageProps<"/superadmin/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/superadmin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Florerías
      </Link>
      <Suspense fallback={<ListSkeleton />}>
        <FloristDetail {...props} />
      </Suspense>
    </div>
  );
}

async function FloristDetail({ params }: PageProps<"/superadmin/[id]">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: f, error }, { data: plans }, { data: team }] = await Promise.all([
    supabase.rpc("admin_florists").eq("id", id).maybeSingle(),
    supabase.from("plans").select("id, name, price_monthly, active").order("price_monthly"),
    supabase.rpc("get_team", { p_florist_id: id }),
  ]);
  if (error) throw error;
  if (!f) notFound();

  return (
    <>
      <header className="flex items-center gap-4">
        <span
          className="flex size-14 shrink-0 items-center justify-center rounded-full font-heading text-2xl"
          style={{ backgroundColor: f.primary_color, color: readableForeground(f.primary_color) }}
        >
          {f.name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-3xl">{f.name}</h1>
            {f.status === "suspended" && <Badge variant="destructive">Suspendida</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            <Link href={`/${f.slug}`} target="_blank" className="inline-flex items-center gap-1 hover:underline">
              /{f.slug} <ExternalLink className="size-3.5" />
            </Link>
            {" · "}Pedidos {f.order_prefix}-0001 · Alta {formatDate(f.created_at)}
          </p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Pedidos", String(f.orders_total)],
          ["Últimos 30 días", String(f.orders_30d)],
          ["Vendido · 30 días", formatARS(f.revenue_30d)],
          ["Actividad", relativeActivity(f.last_activity_at)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-background p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <StatusControl id={f.id} status={f.status} />

      <SubscriptionForm
        id={f.id}
        plans={(plans ?? []).filter((p) => p.active || p.id === f.plan_id)}
        defaults={{
          plan_id: f.plan_id ?? "",
          subscription_status: f.subscription_status,
          trial_ends_at: toDateInput(f.trial_ends_at),
        }}
      />

      <section className="space-y-3 rounded-2xl border bg-background p-4 sm:p-5">
        <div>
          <h2 className="font-sans text-base font-semibold">Equipo</h2>
          <p className="text-sm text-muted-foreground">Los dueños suman y quitan personas desde su configuración.</p>
        </div>
        <ul className="divide-y rounded-xl border">
          {(team ?? []).map((m) => (
            <li key={m.membership_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.full_name || m.email}</p>
                <p className="truncate text-muted-foreground">{m.email}</p>
              </div>
              <Badge variant="secondary">{ROLE_LABEL[m.role]}</Badge>
              {m.pending && (
                <>
                  <Badge variant="outline" className="text-amber-700">Invitación pendiente</Badge>
                  <ResendInviteButton floristId={f.id} userId={m.user_id} />
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
