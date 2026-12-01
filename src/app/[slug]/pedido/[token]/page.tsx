import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CalendarClock, Check, MapPin, MessageCircle, Truck } from "lucide-react";
import { StoreSkeleton } from "@/components/skeletons";
import { StoreTopBar } from "@/components/store/store-top-bar";
import { formatARS, formatDateLong, formatTime } from "@/lib/format";
import { STATUS_LABEL, statusSteps, type PublicOrder } from "@/lib/orders";
import { createPublicClient } from "@/lib/supabase/public";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { ReceiptUpload } from "./receipt-upload";
import { OrderLive } from "./order-live";

export const metadata = { title: "Tu pedido", robots: { index: false, follow: false } };

export default function OrderPage(props: PageProps<"/[slug]/pedido/[token]">) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <OrderContent {...props} />
    </Suspense>
  );
}

async function OrderContent({ params }: PageProps<"/[slug]/pedido/[token]">) {
  const { slug, token } = await params;
  await connection();
  const { data } = await createPublicClient().rpc("get_order_by_token", { p_token: token });
  const order = data as PublicOrder | null;
  if (!order || order.florist.slug !== slug) notFound();

  const f = order.florist;
  const cancelled = order.status === "cancelled";
  const steps = statusSteps(order.fulfillment);
  const reachedAt = new Map(order.history.map((h) => [h.status, h.at]));
  const currentIdx = steps.indexOf(order.status);
  const whatsappUrl = f.whatsapp
    ? `https://wa.me/${f.whatsapp}?text=${encodeURIComponent(`¡Hola ${f.name}! Les escribo por mi pedido ${order.code}.`)}`
    : null;

  return (
    <>
      <StoreTopBar slug={slug} name={f.name} />
      {order.status !== "delivered" && order.status !== "cancelled" && <OrderLive token={token} />}
      <main className="mx-auto w-full max-w-xl flex-1 space-y-6 px-4 pt-8 pb-16">
        <header className="text-center">
          {!cancelled && (
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-7" />
            </div>
          )}
          <h1 className="text-3xl">
            {cancelled ? "Pedido cancelado" : order.status === "new" ? `¡Gracias, ${order.customer_name.split(" ")[0]}!` : STATUS_LABEL[order.status]}
          </h1>
          <p className="mt-1 text-muted-foreground">
            Pedido <span className="font-mono font-semibold text-foreground">{order.code}</span>
            {order.status === "new" && " · La florería lo va a confirmar en breve"}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">Esta página se actualiza sola. Guardá el link para volver cuando quieras.</p>
        </header>

        {!cancelled && (
          <ol className="rounded-2xl border bg-background p-4">
            {steps.map((s, i) => {
              const done = i <= currentIdx;
              const at = reachedAt.get(s);
              return (
                <li key={s} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border-2",
                        done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
                      )}
                    >
                      {done && <Check className="size-3.5" />}
                    </span>
                    {i < steps.length - 1 && <span className={cn("w-0.5 flex-1", i < currentIdx ? "bg-primary" : "bg-border")} />}
                  </div>
                  <div className="pb-5">
                    <p className={cn("text-sm", i === currentIdx ? "font-semibold" : done ? "" : "text-muted-foreground")}>
                      {STATUS_LABEL[s]}
                    </p>
                    {at && (
                      <p className="text-xs text-muted-foreground">
                        {new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(at))}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <section className="space-y-3 rounded-2xl border bg-background p-4">
          <p className="flex items-start gap-2 text-sm">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{order.fulfillment === "pickup" ? "Retiro" : "Entrega"}</span> el <span className="first-letter:lowercase">{formatDateLong(order.scheduled_date)}</span> de {formatTime(order.slot_start)} a {formatTime(order.slot_end)}
            </span>
          </p>
          {order.fulfillment === "delivery" && (
            <p className="flex items-start gap-2 text-sm">
              <Truck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                {order.delivery_address}
                {order.delivery_reference && <span className="text-muted-foreground"> · {order.delivery_reference}</span>}
                {order.zone_name && <span className="block text-muted-foreground">Zona {order.zone_name}</span>}
                {order.recipient_name && <span className="block">Recibe: {order.recipient_name}</span>}
              </span>
            </p>
          )}
          {order.fulfillment === "pickup" && f.address && (
            <p className="flex items-start gap-2 text-sm">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                {f.address}
                {f.maps_url && (
                  <>
                    {" · "}
                    <a href={f.maps_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Cómo llegar</a>
                  </>
                )}
              </span>
            </p>
          )}
          {order.fulfillment === "pickup" && f.pickup_instructions && <p className="text-sm text-muted-foreground">{f.pickup_instructions}</p>}
        </section>

        <section className="rounded-2xl border bg-background">
          <ul className="divide-y">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3 p-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{item.qty > 1 ? `${item.qty} × ` : ""}{item.name}</p>
                  {item.flowers.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {item.flowers.map((fl) => `${fl.qty} ${fl.name.toLowerCase()}${fl.color_name ? ` ${fl.color_name}` : ""}`).join(", ")}
                    </p>
                  )}
                  {item.extras.length > 0 && (
                    <p className="text-xs text-muted-foreground">+ {item.extras.map((e) => `${e.qty > 1 ? `${e.qty} ` : ""}${e.name}`).join(", ")}</p>
                  )}
                </div>
                <span className="shrink-0 tabular-nums">{formatARS(item.line_total)}</span>
              </li>
            ))}
          </ul>
          {order.card_message && (
            <p className="border-t p-4 text-sm italic text-muted-foreground">Tarjeta: “{order.card_message}”</p>
          )}
          {order.delivery_cost > 0 && (
            <div className="flex justify-between border-t px-4 pt-3 text-sm">
              <span>Envío{order.zone_name ? ` (${order.zone_name})` : ""}</span>
              <span className="tabular-nums">{formatARS(order.delivery_cost)}</span>
            </div>
          )}
          <div className="flex justify-between border-t p-4 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatARS(order.total)}</span>
          </div>
        </section>

        {!cancelled && (
          <section className="space-y-3 rounded-2xl border bg-background p-4">
            <h2 className="font-sans text-base font-semibold">Pago</h2>
            {order.payment_method === "cash" && <p className="text-sm text-muted-foreground">Pagás en efectivo cuando {order.fulfillment === "pickup" ? "retirás" : "lo recibís"}.</p>}
            {order.payment_method === "transfer" && (
              <>
                {order.payment_status === "paid" ? (
                  <p className="text-sm font-medium text-emerald-700">Pago acreditado. ¡Gracias!</p>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Transferí <span className="font-semibold text-foreground">{formatARS(order.total)}</span> y subí el comprobante.
                    </p>
                    <dl className="divide-y rounded-xl bg-muted/50 text-sm">
                      {[
                        ["Alias", f.transfer_alias],
                        ["CBU/CVU", f.transfer_cbu],
                        ["Titular", f.transfer_holder],
                      ]
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                          <div key={k} className="flex items-center justify-between gap-2 px-3 py-2">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="flex min-w-0 items-center gap-1 font-mono">
                              <span className="truncate">{v}</span>
                              {k !== "Titular" && <CopyButton value={v!} label={k!} />}
                            </dd>
                          </div>
                        ))}
                    </dl>
                    <ReceiptUpload token={token} uploaded={order.has_receipt} />
                  </>
                )}
              </>
            )}
          </section>
        )}

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-full border bg-background py-3 text-sm font-medium hover:bg-muted"
          >
            <MessageCircle className="size-4 text-[#25d366]" /> Escribile a {f.name}
          </a>
        )}
      </main>
    </>
  );
}
