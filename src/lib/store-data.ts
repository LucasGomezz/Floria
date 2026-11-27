import "server-only";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

export type StoreBouquet = {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  price: number;
  available: boolean;
  max_qty: number;
  recipe: { flower_id: string; name: string; qty: number; color_name: string | null; color_hex: string | null }[];
};

export type StoreFlower = {
  id: string;
  name: string;
  color_name: string | null;
  color_hex: string | null;
  photo_url: string | null;
  price: number;
  available: number;
  sort: number;
};

export type StoreExtra = {
  id: string;
  name: string;
  category: "wrapping" | "ribbon" | "card" | "box" | "gift" | "other";
  description: string | null;
  price: number;
  photo_url: string | null;
  max: number;
};

/*
 * Datos en vivo de la tienda (stock de hoy). Sin cache a propósito: cambian con
 * cada venta. Corren como anon, así que RLS limita a florerías activas y a hoy.
 */

export async function getBouquetsToday(floristId: string): Promise<StoreBouquet[]> {
  await connection();
  const { data, error } = await createPublicClient().rpc("get_bouquets_today", { p_florist_id: floristId });
  if (error) throw error;
  return (data ?? [])
    .filter((b) => b.enabled_today)
    .map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      photo_url: b.photo_url,
      price: b.price,
      available: b.available,
      max_qty: b.max_qty,
      recipe: b.recipe as StoreBouquet["recipe"],
    }));
}

export async function getFlowersToday(floristId: string): Promise<StoreFlower[]> {
  await connection();
  const { data, error } = await createPublicClient()
    .from("daily_stock")
    .select("qty_available, price, flower:flowers!inner(id, name, color_name, color_hex, photo_url, sort)")
    .eq("florist_id", floristId)
    .gt("qty_available", 0);
  if (error) throw error;
  return (data ?? [])
    .map((s) => ({
      id: s.flower.id,
      name: s.flower.name,
      color_name: s.flower.color_name,
      color_hex: s.flower.color_hex,
      photo_url: s.flower.photo_url,
      price: s.price,
      available: s.qty_available,
      sort: s.flower.sort,
    }))
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "es"));
}

export async function getExtras(floristId: string): Promise<StoreExtra[]> {
  await connection();
  const { data, error } = await createPublicClient()
    .from("extras")
    .select("id, name, category, description, price, photo_url, stock, sort")
    .eq("florist_id", floristId)
    .order("sort")
    .order("name");
  if (error) throw error;
  return (data ?? [])
    .filter((e) => e.stock === null || e.stock > 0)
    .map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      description: e.description,
      price: e.price,
      photo_url: e.photo_url,
      max: Math.min(e.stock ?? 20, 20),
    }));
}
