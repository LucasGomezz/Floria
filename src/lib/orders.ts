export type OrderStatus = "new" | "confirmed" | "preparing" | "ready" | "out_for_delivery" | "delivered" | "cancelled";
export type Fulfillment = "pickup" | "delivery";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Recibido",
  confirmed: "Confirmado",
  preparing: "En preparación",
  ready: "Listo para retirar",
  out_for_delivery: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

/** Pasos que ve el cliente según cómo recibe el pedido. */
export function statusSteps(fulfillment: Fulfillment): OrderStatus[] {
  return fulfillment === "pickup"
    ? ["new", "confirmed", "preparing", "ready", "delivered"]
    : ["new", "confirmed", "preparing", "out_for_delivery", "delivered"];
}

/** Datos públicos de un pedido (get_order_by_token). */
export type PublicOrder = {
  code: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  customer_name: string;
  delivery_address: string | null;
  delivery_reference: string | null;
  recipient_name: string | null;
  zone_name: string | null;
  delivery_cost: number;
  scheduled_date: string;
  slot_start: string;
  slot_end: string;
  card_message: string | null;
  subtotal: number;
  total: number;
  payment_method: "cash" | "transfer" | "mercadopago";
  payment_status: "pending" | "receipt_uploaded" | "paid" | "refunded";
  has_receipt: boolean;
  created_at: string;
  florist: {
    name: string;
    slug: string;
    logo_url: string | null;
    primary_color: string;
    address: string | null;
    maps_url: string | null;
    phone: string | null;
    whatsapp: string | null;
    transfer_alias: string | null;
    transfer_cbu: string | null;
    transfer_holder: string | null;
    pickup_instructions: string | null;
  };
  items: {
    kind: "bouquet" | "custom";
    name: string;
    qty: number;
    unit_price: number;
    line_total: number;
    flowers: { name: string; color_name: string | null; color_hex: string | null; qty: number }[];
    extras: { name: string; qty: number }[];
  }[];
  history: { status: OrderStatus; at: string }[];
};

/** Columnas del tablero del panel. */
export const BOARD_COLUMNS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "new", label: "Nuevos", statuses: ["new"] },
  { key: "confirmed", label: "Confirmados", statuses: ["confirmed"] },
  { key: "preparing", label: "En preparación", statuses: ["preparing"] },
  { key: "ready", label: "Listos / En camino", statuses: ["ready", "out_for_delivery"] },
  { key: "delivered", label: "Entregados", statuses: ["delivered"] },
  { key: "cancelled", label: "Cancelados", statuses: ["cancelled"] },
];

/** El paso siguiente "natural" de un pedido (botón principal). */
export function nextStep(status: OrderStatus, fulfillment: Fulfillment): { to: OrderStatus; label: string } | null {
  switch (status) {
    case "new":
      return { to: "confirmed", label: "Confirmar" };
    case "confirmed":
      return { to: "preparing", label: "Empezar a armar" };
    case "preparing":
      return fulfillment === "pickup" ? { to: "ready", label: "Listo para retirar" } : { to: "out_for_delivery", label: "Salió a entregar" };
    case "ready":
    case "out_for_delivery":
      return { to: "delivered", label: "Entregado" };
    default:
      return null;
  }
}

/** Estados a los que se puede mover a mano (los mismos que acepta change_order_status). */
export function movableStatuses(current: OrderStatus, fulfillment: Fulfillment): OrderStatus[] {
  if (current === "delivered" || current === "cancelled") return [];
  return statusSteps(fulfillment).filter((s) => s !== current);
}

export const STATUS_TONE: Record<OrderStatus, string> = {
  new: "bg-primary text-primary-foreground",
  confirmed: "bg-sky-100 text-sky-900",
  preparing: "bg-amber-100 text-amber-900",
  ready: "bg-emerald-100 text-emerald-900",
  out_for_delivery: "bg-emerald-100 text-emerald-900",
  delivered: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

export const PAYMENT_LABEL = {
  cash: "Efectivo",
  transfer: "Transferencia",
  mercadopago: "Mercado Pago",
} as const;

export const PAYMENT_STATUS_LABEL = {
  pending: "Pago pendiente",
  receipt_uploaded: "Comprobante para revisar",
  paid: "Pagado",
  refunded: "Reintegrado",
} as const;

/** "Hoy", "Mañana", "sáb 29/11" respecto del día de la florería. */
export function relativeDay(iso: string, today: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const diff = Math.round((date.getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  const wd = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(date).replace(".", "");
  return `${wd} ${d}/${m}`;
}
