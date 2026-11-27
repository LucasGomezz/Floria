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
