"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, type ActionState } from "@/lib/actions";
import { dispatchNotifications } from "@/lib/notifications/dispatch";

const statusSchema = z.enum(["new", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"]);

/** Cambia el estado (la base valida transiciones, repone stock al cancelar y encola emails). */
export async function changeStatus(orderId: string, to: string, note?: string): Promise<ActionState> {
  await requireMember();
  const parsed = z
    .object({ id: z.guid(), to: statusSchema, note: z.string().trim().max(300).optional() })
    .safeParse({ id: orderId, to, note: note || undefined });
  if (!parsed.success) return { ok: false, error: "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("change_order_status", {
    p_order_id: parsed.data.id,
    p_to: parsed.data.to,
    p_note: parsed.data.note,
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };

  after(() => dispatchNotifications());
  refresh();
  return { ok: true };
}

/** Marca el pago como recibido (o lo vuelve a pendiente). */
export async function setPaid(orderId: string, paid: boolean): Promise<ActionState> {
  const { florist } = await requireMember();
  if (!z.guid().safeParse(orderId).success) return { ok: false, error: "Pedido no encontrado" };

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("receipt_path")
    .eq("id", orderId)
    .eq("florist_id", florist.id)
    .maybeSingle();
  if (!order) return { ok: false, error: "Pedido no encontrado" };

  const { error } = await supabase
    .from("orders")
    .update({ payment_status: paid ? "paid" : order.receipt_path ? "receipt_uploaded" : "pending" })
    .eq("id", orderId)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: paid ? "Pago registrado" : "Pago marcado como pendiente" };
}

/** Notas internas: solo las ve el equipo. */
export async function saveInternalNotes(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireMember();
  const parsed = z
    .object({ id: z.guid(), notes: z.string().trim().max(1000, "Máximo 1000 caracteres") })
    .safeParse({ id: formData.get("id"), notes: formData.get("notes") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ internal_notes: parsed.data.notes || null })
    .eq("id", parsed.data.id)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: "Nota guardada" };
}
