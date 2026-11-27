import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export type OpeningHour = { weekday: number; opens_at: string; closes_at: string };
export type DeliveryZone = { id: string; name: string; cost: number };
export type PaymentMethod = "cash" | "transfer" | "mercadopago";

export type Storefront = {
  id: string;
  slug: string;
  name: string;
  status: "active" | "suspended";
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  primary_color: string;
  accent_color: string | null;
  address: string | null;
  city: string | null;
  maps_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  socials: { instagram?: string; facebook?: string; tiktok?: string; website?: string };
  timezone: string;
  today: string;
  now_local: string;
  settings: {
    delivery_enabled: boolean;
    min_order_amount: number;
    min_lead_minutes: number;
    slot_minutes: number;
    slot_capacity: number | null;
    max_days_ahead: number;
    min_flowers: number;
    max_flowers: number;
    payment_methods: PaymentMethod[];
    transfer_alias: string | null;
    transfer_cbu: string | null;
    transfer_holder: string | null;
    welcome_message: string | null;
    pickup_instructions: string | null;
  };
  opening_hours: OpeningHour[];
  closures: string[];
  delivery_zones: DeliveryZone[];
};

export type SuspendedStorefront = Pick<Storefront, "id" | "slug" | "name" | "logo_url" | "primary_color"> & {
  status: "suspended";
};

/** Tag de cache de la tienda: invalidar con updateTag(storeTag(slug)) al editar la florería. */
export const storeTag = (slug: string) => `store:${slug}`;

/**
 * Datos públicos de la tienda (marca, horarios, zonas, settings). Cacheado en el
 * servidor: cambia poco y se invalida por tag desde el panel.
 * Ojo: "today"/"now_local" pueden quedar unos minutos viejos; la validación real
 * de fechas la hace place_order() en la base.
 */
export async function getStorefront(slug: string): Promise<Storefront | SuspendedStorefront | null> {
  "use cache";
  cacheTag(storeTag(slug));
  cacheLife("minutes");
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("get_storefront", { p_slug: slug });
  if (error) throw error;
  return (data as Storefront | SuspendedStorefront | null) ?? null;
}

export function isActiveStorefront(s: Storefront | SuspendedStorefront): s is Storefront {
  return s.status === "active";
}
