import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "./email";
import { renderEmail, type OrderEmailData } from "./templates";

const MAX_ATTEMPTS = 5;

/**
 * Despachador del outbox de notificaciones. Las funciones de la base solo
 * encolan (place_order, change_order_status, trigger de pedido nuevo); acá se
 * renderiza y se manda. Se llama con after() tras cada acción y desde el cron
 * /api/cron/notifications para reintentos. Agregar WhatsApp API = otro canal acá.
 */
export async function dispatchNotifications(limit = 20): Promise<{ sent: number; failed: number; skipped: number }> {
  const admin = createAdminClient();
  const { data: batch, error } = await admin.rpc("claim_notifications", { p_limit: limit });
  if (error) {
    console.error("[notifications] claim", error);
    return { sent: 0, failed: 0, skipped: 0 };
  }

  const result = { sent: 0, failed: 0, skipped: 0 };
  const cache = new Map<string, OrderEmailData | null>();

  for (const n of batch ?? []) {
    try {
      if (n.channel !== "email" || !n.recipient || !n.order_id) {
        await finish(n.id, "skipped", "Canal no soportado por el despachador");
        result.skipped++;
        continue;
      }
      if (!cache.has(n.order_id)) cache.set(n.order_id, await loadOrder(n.order_id));
      const data = cache.get(n.order_id);
      const email = data ? renderEmail(n.template, data) : null;
      if (!data || !email) {
        await finish(n.id, "skipped", data ? `Plantilla desconocida: ${n.template}` : "Pedido no encontrado");
        result.skipped++;
        continue;
      }

      const sent = await sendEmail({
        to: n.recipient,
        ...email,
        // El cliente responde a la florería; la florería, al cliente si dejó email.
        replyTo: n.template === "new_order_florist" ? null : data.florist.email,
      });
      if (sent.status === "skipped") {
        await finish(n.id, "skipped", sent.reason);
        result.skipped++;
      } else {
        await finish(n.id, "sent", null);
        result.sent++;
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[notifications] envío", n.id, message);
      // Vuelve a pendiente para reintentar, salvo que ya haya agotado los intentos.
      await admin
        .from("notifications")
        .update({
          status: n.attempts >= MAX_ATTEMPTS ? "failed" : "pending",
          last_error: message.slice(0, 500),
          locked_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", n.id);
      result.failed++;
    }
  }
  return result;

  async function finish(id: string, status: "sent" | "skipped", lastError: string | null) {
    await admin
      .from("notifications")
      .update({
        status,
        last_error: lastError,
        sent_at: status === "sent" ? new Date().toISOString() : null,
        locked_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
  }
}

async function loadOrder(orderId: string): Promise<OrderEmailData | null> {
  const admin = createAdminClient();
  const { data: o } = await admin
    .from("orders")
    .select(
      `code, tracking_token, customer_name, customer_phone, fulfillment, scheduled_date, slot_start, slot_end,
       delivery_address, delivery_reference, recipient_name, zone_name, delivery_cost,
       total, payment_method, card_message, cancel_reason,
       florist:florists!inner(name, slug, primary_color, address, email, whatsapp),
       items:order_items(name, qty, line_total, created_at,
         flowers:order_item_flowers(name, color_name, qty),
         extras:order_item_extras(name, qty))`,
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!o) return null;

  return {
    code: o.code,
    token: o.tracking_token,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    fulfillment: o.fulfillment,
    scheduledDate: o.scheduled_date,
    slotStart: o.slot_start,
    slotEnd: o.slot_end,
    deliveryAddress: o.delivery_address,
    deliveryReference: o.delivery_reference,
    recipientName: o.recipient_name,
    zoneName: o.zone_name,
    deliveryCost: o.delivery_cost,
    total: o.total,
    paymentMethod: o.payment_method,
    cardMessage: o.card_message,
    cancelReason: o.cancel_reason,
    items: [...o.items]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((i) => ({
        name: i.name,
        qty: i.qty,
        total: i.line_total,
        detail: [
          i.flowers.map((f) => `${f.qty} ${f.name.toLowerCase()}${f.color_name ? ` ${f.color_name}` : ""}`).join(", "),
          i.extras.map((e) => e.name).join(", "),
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    florist: {
      name: o.florist.name,
      slug: o.florist.slug,
      primaryColor: o.florist.primary_color,
      address: o.florist.address,
      email: o.florist.email,
      whatsapp: o.florist.whatsapp,
    },
  };
}
