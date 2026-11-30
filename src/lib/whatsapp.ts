import { formatDateLong, formatTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";

/**
 * Número para wa.me a partir de lo que escribió el cliente (Argentina por defecto).
 * "11 5555-1234" → 5491155551234 · "0341 15 555-1234" → 5493415551234.
 * Es "mejor esfuerzo": WhatsApp igual deja corregir el número antes de enviar.
 */
export function toWhatsAppNumber(raw: string, country = "54"): string {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith(country)) {
    d = d.slice(country.length);
    if (d.startsWith("9")) d = d.slice(1);
  }
  if (d.startsWith("0")) d = d.slice(1);
  // Quitar el "15" de celulares escritos a la vieja usanza (área de 2 a 4 dígitos + 15)
  if (d.length === 12) {
    for (const areaLen of [2, 3, 4]) {
      if (d.slice(areaLen, areaLen + 2) === "15") {
        d = d.slice(0, areaLen) + d.slice(areaLen + 2);
        break;
      }
    }
  }
  return country === "54" ? `549${d}` : `${country}${d}`;
}

export function whatsappUrl(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

type MessageData = {
  status: OrderStatus;
  code: string;
  customerName: string;
  floristName: string;
  fulfillment: "pickup" | "delivery";
  scheduledDate: string;
  slotStart: string;
  slotEnd: string;
  address: string | null;
  trackingUrl: string;
};

/** Mensaje sugerido para mandarle al cliente según el estado del pedido. */
export function customerMessage(d: MessageData): string {
  const hi = `¡Hola ${d.customerName.split(" ")[0]}! Te escribimos de ${d.floristName}.`;
  const when = `el ${formatDateLong(d.scheduledDate)} de ${formatTime(d.slotStart)} a ${formatTime(d.slotEnd)}`;
  const track = `Podés seguirlo acá: ${d.trackingUrl}`;
  switch (d.status) {
    case "new":
    case "confirmed":
      return `${hi} Confirmamos tu pedido ${d.code} para ${when}. ${track}`;
    case "preparing":
      return `${hi} Ya estamos armando tu pedido ${d.code} 💐 ${track}`;
    case "ready":
      return `${hi} Tu pedido ${d.code} está listo para retirar${d.address ? ` en ${d.address}` : ""}. ¡Te esperamos!`;
    case "out_for_delivery":
      return `${hi} Tu pedido ${d.code} ya salió para tu dirección. ${track}`;
    case "delivered":
      return `${hi} ¡Gracias por elegirnos! Esperamos que te encanten las flores 🌷`;
    case "cancelled":
      return `${hi} Lamentamos avisarte que tuvimos que cancelar tu pedido ${d.code}. ¿Te podemos ayudar con otra opción?`;
  }
}
