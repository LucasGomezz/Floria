import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Mail, MapPin, MessageSquareText, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ListSkeleton } from "@/components/skeletons";
import { requireMember } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { formatARS, formatDateLong, formatTime } from "@/lib/format";
import { PAYMENT_LABEL, relativeDay, STATUS_LABEL, STATUS_TONE, type OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { customerMessage, toWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";
import { NotesForm, PaymentPanel, StatusActions } from "./controls";

export const metadata = { title: "Pedido" };

export default function OrderDetailPage(props: PageProps<"/admin/pedidos/[id]">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

async function OrderDetail({ params }: PageProps<"/admin/pedidos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { florist } = await requireMember();
  const supabase = await createClient();

  const [{ data: o }, { data: today }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `*, items:order_items(id, kind, name, qty, unit_price, line_total, created_at,
           flowers:order_item_flowers(name, color_name, color_hex, qty, unit_price),
           extras:order_item_extras(name, qty, unit_price)),
         history:order_status_history(from_status, to_status, note, created_at, changed_by)`,
      )
      .eq("id", id)
      .eq("florist_id", florist.id)
      .maybeSingle(),
    supabase.rpc("florist_today", { p_florist_id: florist.id }),
  ]);
  if (!o) notFound();

  const { data: floristInfo } = await supabase.from("florists").select("address").eq("id", florist.id).single();
  const receiptUrl = o.receipt_path
    ? (await supabase.storage.from("payment-receipts").createSignedUrl(o.receipt_path, 60 * 10)).data?.signedUrl ?? null
    : null;

  const trackingUrl = `${SITE_URL}/${florist.slug}/pedido/${o.tracking_token}`;
  const wa = whatsappUrl(
    toWhatsAppNumber(o.customer_phone),
    customerMessage({
      status: o.status as OrderStatus,
      code: o.code,
      customerName: o.customer_name,
      floristName: florist.name,
      fulfillment: o.fulfillment,
      scheduledDate: o.scheduled_date,
      slotStart: o.slot_start,
      slotEnd: o.slot_end,
      address: floristInfo?.address ?? null,
      trackingUrl,
    }),
  );
  const items = [...o.items].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const history = [...o.history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const dt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/admin/pedidos" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Volver a pedidos">
          <ArrowLeft />
        </Link>
        <h1 className="font-mono text-2xl font-semibold">{o.code}</h1>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS_TONE[o.status as OrderStatus])}>
          {STATUS_LABEL[o.status as OrderStatus]}
        </span>
      </div>

      <StatusActions orderId={o.id} status={o.status as OrderStatus} fulfillment={o.fulfillment} />

      <div className="grid gap-5 md:grid-cols-2">
        <section className="space-y-3 rounded-2xl border bg-background p-4">
          <h2 className="font-sans text-sm font-semibold text-muted-foreground uppercase">Cliente</h2>
          <p className="text-lg font-medium">{o.customer_name}</p>
          <div className="flex flex-wrap gap-2">
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm" })}>
              <MessageSquareText /> WhatsApp
            </a>
            <a href={`tel:${o.customer_phone}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
              <Phone /> {o.customer_phone}
            </a>
            {o.customer_email && (
              <a href={`mailto:${o.customer_email}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                <Mail /> Email
              </a>
            )}
          </div>
          <p className="text-xs text-muted-foreground">El botón de WhatsApp abre un mensaje listo según el estado del pedido.</p>
        </section>

        <section className="space-y-3 rounded-2xl border bg-background p-4">
          <h2 className="font-sans text-sm font-semibold text-muted-foreground uppercase">
            {o.fulfillment === "pickup" ? "Retira en el local" : "Envío"}
          </h2>
          <p className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{relativeDay(o.scheduled_date, today!)}</span> · {formatDateLong(o.scheduled_date)}
              <br />
              {formatTime(o.slot_start)} a {formatTime(o.slot_end)}
            </span>
          </p>
          {o.fulfillment === "delivery" && (
            <p className="flex items-start gap-2 text-sm">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                {o.delivery_address}
                {o.delivery_reference && <span className="block text-muted-foreground">{o.delivery_reference}</span>}
                {o.zone_name && <span className="block text-muted-foreground">Zona {o.zone_name}</span>}
                {o.recipient_name && <span className="mt-1 block font-medium">Recibe: {o.recipient_name}</span>}
                {o.recipient_phone && (
                  <a href={`tel:${o.recipient_phone}`} className="block text-primary hover:underline">
                    Tel. de quien recibe: {o.recipient_phone}
                  </a>
                )}
              </span>
            </p>
          )}
        </section>
      </div>

      {o.card_message && (
        <section className="rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-4">
          <h2 className="font-sans text-sm font-semibold text-primary uppercase">Mensaje para la tarjeta</h2>
          <p className="mt-2 font-heading text-xl">“{o.card_message}”</p>
        </section>
      )}

      <section className="rounded-2xl border bg-background">
        <h2 className="border-b p-4 font-sans text-sm font-semibold text-muted-foreground uppercase">Qué hay que armar</h2>
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.id} className="space-y-2 p-4">
              <div className="flex justify-between gap-3">
                <p className="font-medium">{i.qty > 1 ? `${i.qty} × ` : ""}{i.name}</p>
                <span className="tabular-nums">{formatARS(i.line_total)}</span>
              </div>
              {i.flowers.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {i.flowers.map((f, k) => (
                    <li key={k} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm">
                      <span className="size-3 rounded-full border" style={{ backgroundColor: f.color_hex ?? "#ccc" }} />
                      {f.qty} {f.name.toLowerCase()} {f.color_name}
                    </li>
                  ))}
                </ul>
              )}
              {i.extras.length > 0 && (
                <p className="text-sm text-muted-foreground">+ {i.extras.map((e) => `${e.qty > 1 ? `${e.qty} ` : ""}${e.name}`).join(", ")}</p>
              )}
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t p-4 text-sm">
          {o.delivery_cost > 0 && (
            <div className="flex justify-between"><dt>Envío</dt><dd className="tabular-nums">{formatARS(o.delivery_cost)}</dd></div>
          )}
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatARS(o.total)}</dd></div>
        </dl>
        {o.customer_notes && <p className="border-t p-4 text-sm"><span className="font-medium">Aclaraciones del cliente:</span> {o.customer_notes}</p>}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <PaymentPanel
          orderId={o.id}
          method={PAYMENT_LABEL[o.payment_method]}
          status={o.payment_status}
          receiptUrl={receiptUrl}
          closed={o.status === "cancelled"}
        />
        <NotesForm orderId={o.id} notes={o.internal_notes} />
      </div>

      <section className="rounded-2xl border bg-background p-4">
        <h2 className="mb-3 font-sans text-sm font-semibold text-muted-foreground uppercase">Historial</h2>
        <ol className="space-y-2 text-sm">
          {history.map((h, k) => (
            <li key={k} className="flex justify-between gap-3">
              <span>
                {STATUS_LABEL[h.to_status as OrderStatus]}
                {h.note && <span className="text-muted-foreground"> · {h.note}</span>}
                {!h.changed_by && h.to_status === "new" && <span className="text-muted-foreground"> · tienda online</span>}
              </span>
              <span className="shrink-0 text-muted-foreground">{dt.format(new Date(h.created_at))}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">
          Link de seguimiento del cliente:{" "}
          <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary hover:underline">
            {trackingUrl}
          </a>
        </p>
      </section>
    </div>
  );
}
