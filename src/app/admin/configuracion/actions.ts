"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage, invalid, type ActionState } from "@/lib/actions";
import { storeTag } from "@/lib/tenant";
import {
  closureSchema,
  hoursSchema,
  orderSettingsSchema,
  slotsSchema,
  storeProfileSchema,
  zoneSchema,
  type HourRow,
} from "@/lib/validation/settings";

/*
 * Configuración de la florería: solo el owner (requireOwner + RLS "owner gestiona").
 * La tienda pública cachea get_storefront por tag: después de cada cambio se
 * invalida con updateTag para que se vea al instante.
 */

async function done(slug: string, message: string): Promise<ActionState> {
  updateTag(storeTag(slug));
  refresh();
  return { ok: true, message };
}

export async function saveStoreProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = storeProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { welcome_message, instagram, facebook, website, ...profile } = parsed.data;

  const supabase = await createClient();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    supabase
      .from("florists")
      .update({
        ...profile,
        socials: Object.fromEntries(Object.entries({ instagram, facebook, website }).filter(([, v]) => v)),
      })
      .eq("id", florist.id),
    supabase.from("florist_settings").update({ welcome_message }).eq("florist_id", florist.id),
  ]);
  if (e1 || e2) return { ok: false, error: dbErrorMessage(e1 ?? e2) };
  return done(florist.slug, "Datos de la tienda guardados");
}

export async function saveHours(rows: HourRow[]): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = hoursSchema.safeParse(rows);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Horarios inválidos" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_opening_hours", { p_florist_id: florist.id, p_hours: parsed.data });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, "Horarios guardados");
}

export async function saveSlots(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = slotsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("florist_settings").update(parsed.data).eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, "Franjas guardadas");
}

export async function addClosure(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = closureSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("closures").insert({ ...parsed.data, florist_id: florist.id });
  if (error) {
    return { ok: false, error: error.code === "23505" ? "Ese día ya está marcado como cerrado" : dbErrorMessage(error) };
  }
  return done(florist.slug, "Día cerrado agregado");
}

export async function removeClosure(id: string): Promise<ActionState> {
  const { florist } = await requireOwner();
  if (!z.guid().safeParse(id).success) return { ok: false, error: "No encontrado" };
  const supabase = await createClient();
  const { error } = await supabase.from("closures").delete().eq("id", id).eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, "Día cerrado quitado");
}

export async function saveOrderSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = orderSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { accept_cash, accept_transfer, ...settings } = parsed.data;

  // Mercado Pago (fase 7) se conserva si ya estaba activado.
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("florist_settings")
    .select("payment_methods")
    .eq("florist_id", florist.id)
    .single();
  const payment_methods = [
    ...(accept_cash ? (["cash"] as const) : []),
    ...(accept_transfer ? (["transfer"] as const) : []),
    ...(current?.payment_methods.includes("mercadopago") ? (["mercadopago"] as const) : []),
  ];

  const { error } = await supabase
    .from("florist_settings")
    .update({ ...settings, payment_methods })
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, "Configuración de pedidos guardada");
}

export async function setDeliveryEnabled(enabled: boolean): Promise<ActionState> {
  const { florist } = await requireOwner();
  const supabase = await createClient();
  if (enabled) {
    const { count } = await supabase
      .from("delivery_zones")
      .select("id", { count: "exact", head: true })
      .eq("florist_id", florist.id)
      .eq("active", true);
    if (!count) return { ok: false, error: "Primero agregá al menos una zona de envío" };
  }
  const { error } = await supabase
    .from("florist_settings")
    .update({ delivery_enabled: z.boolean().parse(enabled) })
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, enabled ? "Envíos activados" : "Envíos desactivados");
}

export async function saveZone(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { florist } = await requireOwner();
  const parsed = zoneSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const rawId = formData.get("id");
  if (rawId) {
    if (!z.guid().safeParse(rawId).success) return { ok: false, error: "Zona no encontrada" };
    const { error } = await supabase
      .from("delivery_zones")
      .update(parsed.data)
      .eq("id", String(rawId))
      .eq("florist_id", florist.id);
    if (error) return { ok: false, error: dbErrorMessage(error) };
    return done(florist.slug, "Zona guardada");
  }

  const { data: last } = await supabase
    .from("delivery_zones")
    .select("sort")
    .eq("florist_id", florist.id)
    .order("sort", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("delivery_zones")
    .insert({ ...parsed.data, florist_id: florist.id, sort: (last?.sort ?? 0) + 1 });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  return done(florist.slug, `Zona ${parsed.data.name} agregada`);
}

/** Pausar / reactivar. No se borra: los pedidos viejos guardan su zona. */
export async function setZoneActive(id: string, active: boolean): Promise<ActionState> {
  const { florist } = await requireOwner();
  if (!z.guid().safeParse(id).success) return { ok: false, error: "Zona no encontrada" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("delivery_zones")
    .update({ active: z.boolean().parse(active) })
    .eq("id", id)
    .eq("florist_id", florist.id);
  if (error) return { ok: false, error: dbErrorMessage(error) };

  // Si no queda ninguna zona activa, los envíos se apagan solos.
  if (!active) {
    const { count } = await supabase
      .from("delivery_zones")
      .select("id", { count: "exact", head: true })
      .eq("florist_id", florist.id)
      .eq("active", true);
    if (!count) await supabase.from("florist_settings").update({ delivery_enabled: false }).eq("florist_id", florist.id);
  }
  return done(florist.slug, active ? "Zona reactivada" : "Zona pausada");
}
