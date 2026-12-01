import "server-only";
import { SITE_URL } from "@/lib/config";
import { formatARS, formatDateLong, formatTime } from "@/lib/format";

export type OrderEmailData = {
  code: string;
  token: string;
  customerName: string;
  customerPhone: string;
  fulfillment: "pickup" | "delivery";
  scheduledDate: string;
  slotStart: string;
  slotEnd: string;
  deliveryAddress: string | null;
  deliveryReference: string | null;
  recipientName: string | null;
  zoneName: string | null;
  deliveryCost: number;
  total: number;
  paymentMethod: "cash" | "transfer" | "mercadopago";
  cardMessage: string | null;
  cancelReason: string | null;
  items: { name: string; qty: number; detail: string; total: number }[];
  florist: { name: string; slug: string; primaryColor: string; address: string | null; email: string | null; whatsapp: string | null };
};

type Rendered = { subject: string; html: string; text: string };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const when = (d: OrderEmailData) =>
  `${formatDateLong(d.scheduledDate)} de ${formatTime(d.slotStart)} a ${formatTime(d.slotEnd)}`;

export const trackingUrl = (d: Pick<OrderEmailData, "token" | "florist">) => `${SITE_URL}/${d.florist.slug}/pedido/${d.token}`;

/** Plantillas de email. La clave coincide con notifications.template. */
export function renderEmail(template: string, d: OrderEmailData): Rendered | null {
  const first = d.customerName.split(" ")[0];
  const place = where(d);

  switch (template) {
    case "order_received":
      return layout(d, {
        subject: `Recibimos tu pedido ${d.code} · ${d.florist.name}`,
        title: `¡Gracias, ${first}!`,
        lead: `Recibimos tu pedido <b>${d.code}</b>. ${d.florist.name} lo va a confirmar en breve.`,
        showItems: true,
        cta: "Ver mi pedido",
      });
    case "order_confirmed":
      return layout(d, {
        subject: `Tu pedido ${d.code} está confirmado`,
        title: "Pedido confirmado",
        lead: `${d.florist.name} confirmó tu pedido <b>${d.code}</b> para el ${when(d)}.`,
        cta: "Seguir mi pedido",
      });
    case "order_ready":
      return layout(d, {
        subject: `Tu pedido ${d.code} está listo para retirar`,
        title: "¡Está listo!",
        lead: `Tu pedido <b>${d.code}</b> ya está listo. ${esc(place)}. Mostrá el código al retirar.`,
        cta: "Ver detalles",
      });
    case "order_out_for_delivery":
      return layout(d, {
        subject: `Tu pedido ${d.code} está en camino`,
        title: "¡En camino!",
        lead: `Tu pedido <b>${d.code}</b> salió para ${esc(d.deliveryAddress ?? "tu dirección")}.`,
        cta: "Seguir mi pedido",
      });
    case "order_cancelled":
      return layout(d, {
        subject: `Tu pedido ${d.code} fue cancelado`,
        title: "Pedido cancelado",
        lead: `${d.florist.name} canceló tu pedido <b>${d.code}</b>.${d.cancelReason ? ` Motivo: ${esc(d.cancelReason)}.` : ""} Si tenés dudas, respondé este email.`,
        cta: "Ver pedido",
      });
    case "new_order_florist":
      return layout(d, {
        subject: `Nuevo pedido ${d.code} · ${formatARS(d.total)}`,
        title: `Nuevo pedido ${d.code}`,
        lead: `${esc(d.customerName)} (${esc(d.customerPhone)}) hizo un pedido para el ${when(d)}${d.fulfillment === "delivery" ? `, con envío a ${esc(d.deliveryAddress ?? "")}${d.zoneName ? ` (${esc(d.zoneName)})` : ""}` : ", para retirar"}. ${d.paymentMethod === "transfer" ? "Paga por transferencia." : "Paga en efectivo."}`,
        showItems: true,
        cta: "Abrir en el panel",
        href: `${SITE_URL}/admin/pedidos`,
        toFlorist: true,
      });
    default:
      return null;
  }
}

function layout(
  d: OrderEmailData,
  o: { subject: string; title: string; lead: string; cta: string; href?: string; showItems?: boolean; toFlorist?: boolean },
): Rendered {
  const href = o.href ?? trackingUrl(d);
  const color = d.florist.primaryColor;
  const items = o.showItems
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-top:1px solid #eee">
        ${d.items
          .map(
            (i) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px">
              <b>${i.qty > 1 ? `${i.qty} × ` : ""}${esc(i.name)}</b>${i.detail ? `<br><span style="color:#777;font-size:12px">${esc(i.detail)}</span>` : ""}
            </td><td align="right" style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px;white-space:nowrap">${formatARS(i.total)}</td></tr>`,
          )
          .join("")}
        ${d.deliveryCost > 0 ? `<tr><td style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px">Envío${d.zoneName ? ` (${esc(d.zoneName)})` : ""}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px">${formatARS(d.deliveryCost)}</td></tr>` : ""}
        <tr><td style="padding:12px 0;font-weight:bold">Total</td><td align="right" style="padding:12px 0;font-weight:bold">${formatARS(d.total)}</td></tr>
      </table>
      ${d.cardMessage ? `<p style="font-size:14px;color:#555;font-style:italic">Tarjeta: “${esc(d.cardMessage)}”</p>` : ""}`
    : "";

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#faf8f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#222">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;padding:32px">
      <tr><td>
        <p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px;color:${color}">${esc(d.florist.name)}</p>
        <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:28px;font-weight:normal">${esc(o.title)}</h1>
        <p style="margin:0;font-size:16px;line-height:1.5">${o.lead}</p>
        ${!o.toFlorist ? `<p style="margin:16px 0 0;font-size:14px;color:#555">${esc(where(d))} · ${esc(when(d))}</p>` : ""}
        ${items}
        <p style="margin:28px 0 8px"><a href="${href}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:600">${esc(o.cta)}</a></p>
      </td></tr>
    </table>
    <p style="font-size:12px;color:#999;margin-top:16px">Enviado por ${esc(d.florist.name)} a través de Floria</p>
  </td></tr></table></body></html>`;

  const text = [
    d.florist.name,
    "",
    o.title,
    o.lead.replace(/<[^>]+>/g, ""),
    o.toFlorist ? "" : `${where(d)} · ${when(d)}`,
    o.showItems ? d.items.map((i) => `- ${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}: ${formatARS(i.total)}`).join("\n") : "",
    o.showItems ? `Total: ${formatARS(d.total)}` : "",
    "",
    `${o.cta}: ${href}`,
  ]
    .filter((l) => l !== "")
    .join("\n");

  return { subject: o.subject, html, text };
}

function where(d: OrderEmailData) {
  if (d.fulfillment === "pickup") return `Retiro en ${d.florist.address ?? d.florist.name}`;
  return [
    `Envío a ${d.deliveryAddress ?? ""}`,
    d.deliveryReference,
    d.recipientName ? `recibe ${d.recipientName}` : null,
  ]
    .filter(Boolean)
    .join(", ");
}
