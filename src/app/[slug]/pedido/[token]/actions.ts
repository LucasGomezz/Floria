"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { dbErrorMessage } from "@/lib/actions";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

/**
 * Paso 1 del comprobante: el servidor valida el pedido por token y genera una URL
 * firmada para subir UN archivo a payment-receipts/<florist_id>/<order_id>/.
 * El bucket es privado; el cliente nunca tiene permiso de escritura general.
 */
export async function createReceiptUpload(
  token: string,
  contentType: string,
): Promise<{ ok: true; path: string; uploadToken: string } | { ok: false; error: string }> {
  if (!tokenSchema.safeParse(token).success) return { ok: false, error: "Pedido no encontrado" };
  const ext = TYPES[contentType];
  if (!ext) return { ok: false, error: "Subí una imagen o un PDF" };

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, florist_id, payment_method, payment_status, status")
    .eq("tracking_token", token)
    .maybeSingle();
  if (!order || order.payment_method !== "transfer" || order.status === "cancelled") {
    return { ok: false, error: "Este pedido no admite comprobante" };
  }
  if (!["pending", "receipt_uploaded"].includes(order.payment_status)) {
    return { ok: false, error: "El pago de este pedido ya está registrado" };
  }

  const path = `${order.florist_id}/${order.id}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from("payment-receipts").createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: "No se pudo preparar la subida. Probá de nuevo." };
  return { ok: true, path, uploadToken: data.token };
}

/** Paso 2: con el archivo ya subido, se asocia al pedido. */
export async function confirmReceipt(token: string, path: string): Promise<{ ok: boolean; error?: string }> {
  if (!tokenSchema.safeParse(token).success) return { ok: false, error: "Pedido no encontrado" };
  const { data, error } = await createPublicClient().rpc("attach_payment_receipt", { p_token: token, p_path: path });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (!data) return { ok: false, error: "Este pedido no admite comprobante" };
  refresh();
  return { ok: true };
}
