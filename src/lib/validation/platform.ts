import { z } from "zod";
import { RESERVED_SEGMENTS } from "@/lib/config";
import { emailSchema } from "@/lib/validation/auth";

const optional = (s: z.ZodString) => z.preprocess((v) => (v === "" || v == null ? undefined : v), s.optional());

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "El link tiene que tener al menos 3 caracteres")
  .max(48, "El link puede tener hasta 48 caracteres")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Solo letras sin acentos, números y guiones (ej: rosas-del-sur)")
  .refine((s) => !RESERVED_SEGMENTS.has(s), "Ese link está reservado");

export const prefixSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{1,4}$/, "De 1 a 4 letras, sin números (ej: RS)");

export const newFloristSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre").max(80, "Hasta 80 caracteres"),
  slug: slugSchema,
  order_prefix: prefixSchema,
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elegí un color").transform((c) => c.toLowerCase()),
  plan_id: z.guid("Elegí un plan"),
  owner_email: emailSchema,
  owner_name: optional(z.string().trim().max(80, "Hasta 80 caracteres")),
});

export const SUBSCRIPTION_STATUSES = ["trialing", "active", "past_due", "canceled"] as const;
export const SUBSCRIPTION_LABEL: Record<(typeof SUBSCRIPTION_STATUSES)[number], string> = {
  trialing: "En prueba",
  active: "Al día",
  past_due: "Pago vencido",
  canceled: "Cancelada",
};

export const subscriptionSchema = z.object({
  plan_id: z.guid("Elegí un plan"),
  subscription_status: z.enum(SUBSCRIPTION_STATUSES, "Elegí un estado"),
  trial_ends_at: z.preprocess(
    (v) => (v === "" ? null : v),
    z.iso.date("Fecha inválida").nullable(),
  ),
});

export const MEMBER_ROLES = ["staff", "owner"] as const;
export const ROLE_LABEL: Record<(typeof MEMBER_ROLES)[number], string> = { owner: "Dueño/a", staff: "Equipo" };

export const inviteMemberSchema = z.object({
  email: emailSchema,
  role: z.enum(MEMBER_ROLES, "Elegí un rol"),
});

/** "Rosas del Sur" → "rosas-del-sur" */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

/** "Rosas del Sur" → "RS"; "Jazmín" → "JA" */
export function suggestPrefix(name: string): string {
  const words = slugify(name)
    .split("-")
    .filter((w) => w && !["de", "del", "la", "las", "los", "el", "y", "floreria"].includes(w) && /^[a-z]/.test(w));
  if (words.length === 0) return "FL";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
