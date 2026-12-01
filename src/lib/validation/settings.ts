import { z } from "zod";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import { checkbox, optionalText, pesos, photoUrl } from "./catalog";

const optionalUrl = z.preprocess(
  (v) => {
    if (typeof v !== "string" || v.trim() === "") return null;
    const s = v.trim();
    return /^https?:\/\//i.test(s) ? s : `https://${s}`;
  },
  z.string().url("El link no es válido").max(500).nullable(),
);

const int = (min: number, max: number, msg = "Número inválido") =>
  z.preprocess((v) => (v == null || v === "" ? NaN : Number(String(v).replace(/\D/g, ""))), z.number({ error: msg }).int().min(min, msg).max(max, msg));

// --- Datos de la tienda ------------------------------------------------------------

export const storeProfileSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(80, "Máximo 80 caracteres"),
  description: optionalText(300),
  welcome_message: optionalText(200),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elegí un color").transform((v) => v.toLowerCase()),
  logo_url: photoUrl,
  address: optionalText(120),
  city: optionalText(60),
  maps_url: optionalUrl,
  phone: optionalText(30),
  whatsapp: z.preprocess(
    (v) => (typeof v === "string" && v.replace(/\D/g, "") !== "" ? toWhatsAppNumber(v) : null),
    z.string().regex(/^[0-9]{8,15}$/, "El WhatsApp no es válido").nullable(),
  ),
  email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim().toLowerCase() : null),
    z.email("El email no es válido").nullable(),
  ),
  instagram: z.preprocess(
    (v) =>
      typeof v === "string" && v.trim() !== ""
        ? v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "")
        : null,
    z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Usuario de Instagram inválido").nullable(),
  ),
  facebook: optionalUrl,
  website: optionalUrl,
});

// --- Horarios -------------------------------------------------------------------------

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Hora inválida");

export const hoursSchema = z
  .array(z.object({ weekday: z.number().int().min(0).max(6), opens_at: time, closes_at: time }))
  .max(28)
  .superRefine((rows, ctx) => {
    rows.forEach((r, i) => {
      if (r.closes_at.slice(0, 5) <= r.opens_at.slice(0, 5)) {
        ctx.addIssue({ code: "custom", path: [i], message: "Cada horario tiene que cerrar después de abrir" });
      }
    });
  });
export type HourRow = z.infer<typeof hoursSchema>[number];

export const SLOT_OPTIONS = [30, 60, 90, 120, 180, 240] as const;
export const LEAD_OPTIONS = [
  { value: 0, label: "Sin anticipación" },
  { value: 30, label: "30 minutos" },
  { value: 60, label: "1 hora" },
  { value: 120, label: "2 horas" },
  { value: 180, label: "3 horas" },
  { value: 240, label: "4 horas" },
  { value: 360, label: "6 horas" },
  { value: 720, label: "12 horas" },
  { value: 1440, label: "1 día" },
  { value: 2880, label: "2 días" },
] as const;

export const slotsSchema = z.object({
  slot_minutes: z.preprocess(Number, z.union(SLOT_OPTIONS.map((n) => z.literal(n)) as [z.ZodLiteral<number>, z.ZodLiteral<number>, ...z.ZodLiteral<number>[]], { error: "Elegí la duración" })),
  slot_capacity: z.preprocess(
    (v) => (v == null || String(v).trim() === "" ? null : Number(String(v).replace(/\D/g, ""))),
    z.number().int().min(1, "Mínimo 1").max(200, "Máximo 200").nullable(),
  ),
  min_lead_minutes: int(0, 10080, "Elegí la anticipación"),
  max_days_ahead: int(0, 90, "Entre 0 y 90 días"),
});

export const closureSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elegí una fecha"),
  reason: optionalText(100),
});

// --- Pedidos y pago --------------------------------------------------------------------

export const orderSettingsSchema = z
  .object({
    min_flowers: int(1, 200, "Entre 1 y 200"),
    max_flowers: int(1, 500, "Entre 1 y 500"),
    min_order_amount: z.preprocess((v) => (v == null || v === "" ? "0" : v), pesos("el mínimo")),
    accept_cash: checkbox,
    accept_transfer: checkbox,
    transfer_alias: optionalText(60),
    transfer_cbu: z.preprocess(
      (v) => (typeof v === "string" && v.replace(/\D/g, "") !== "" ? v.replace(/\D/g, "") : null),
      z.string().regex(/^\d{22}$/, "El CBU/CVU tiene 22 números").nullable(),
    ),
    transfer_holder: optionalText(80),
    pickup_instructions: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.max_flowers < v.min_flowers) {
      ctx.addIssue({ code: "custom", path: ["max_flowers"], message: "Tiene que ser mayor o igual al mínimo" });
    }
    if (!v.accept_cash && !v.accept_transfer) {
      ctx.addIssue({ code: "custom", path: ["accept_cash"], message: "Elegí al menos un método de pago" });
    }
    if (v.accept_transfer && !v.transfer_alias && !v.transfer_cbu) {
      ctx.addIssue({ code: "custom", path: ["transfer_alias"], message: "Para transferencias poné el alias o el CBU/CVU" });
    }
  });

// --- Zonas de envío ---------------------------------------------------------------------

export const zoneSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre de la zona").max(60, "Máximo 60 caracteres"),
  cost: pesos("el costo de envío"),
});
