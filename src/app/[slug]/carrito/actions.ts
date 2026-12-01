"use server";

import { after } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { dispatchNotifications } from "@/lib/notifications/dispatch";
import { dbErrorMessage, zodFieldErrors } from "@/lib/actions";
import { getStorefront, isActiveStorefront } from "@/lib/tenant";
import { checkoutSchema, type CheckoutInput } from "@/lib/validation/checkout";

export type PlaceOrderResult =
  | { ok: true; token: string; code: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Crea el pedido. Se valida la forma acá (Zod) y todo lo demás en place_order():
 * stock, precios, horarios, mínimos. Corre como anon: el cliente no tiene cuenta.
 */
export async function placeOrder(slug: string, input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Revisá los datos marcados", fieldErrors: zodFieldErrors(parsed.error) };
  }
  // El honeypot (website) ya se validó vacío; no viaja a la base.
  const order = { ...parsed.data, website: undefined };

  const store = await getStorefront(slug);
  if (!store || !isActiveStorefront(store)) return { ok: false, error: "La florería no está disponible en este momento" };
  if (order.fulfillment === "delivery" && !store.settings.delivery_enabled) {
    return { ok: false, error: "Esta florería no hace envíos" };
  }
  if (!store.settings.payment_methods.includes(order.payment_method)) {
    return { ok: false, error: "Ese método de pago no está disponible" };
  }

  const { data, error } = await createPublicClient().rpc("place_order", {
    p_florist_id: store.id,
    p_order: order,
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };

  // Los emails (cliente y florería) salen después de responder: no demoran el checkout.
  after(() => dispatchNotifications());

  const result = data as { tracking_token: string; code: string };
  return { ok: true, token: result.tracking_token, code: result.code };
}
