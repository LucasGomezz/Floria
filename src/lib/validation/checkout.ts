import { z } from "zod";

const extras = z
  .array(z.object({ extra_id: z.guid(), qty: z.number().int().min(1).max(20) }))
  .max(20)
  .default([]);

export const orderItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bouquet"),
    bouquet_id: z.guid(),
    qty: z.number().int().min(1).max(20),
    extras,
  }),
  z.object({
    kind: z.literal("custom"),
    flowers: z
      .array(z.object({ flower_id: z.guid(), qty: z.number().int().min(1).max(500) }))
      .min(1, "El ramo no tiene flores")
      .max(40),
    extras,
  }),
]);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : undefined));

export const deliverySchema = z.object({
  zone_id: z.guid({ error: "Elegí tu zona" }),
  address: z.string().trim().min(5, "Ingresá la dirección de entrega").max(200, "Máximo 200 caracteres"),
  reference: optionalText(200),
  recipient_name: optionalText(80),
  recipient_phone: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\D/g, "") : undefined))
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().min(8, "Teléfono inválido, con característica").max(15, "Teléfono inválido").optional()),
});

export const checkoutSchema = z
  .object({
  customer: z.object({
    name: z.string().trim().min(2, "Ingresá tu nombre").max(80, "Máximo 80 caracteres"),
    phone: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .pipe(z.string().min(8, "Ingresá un teléfono válido, con característica").max(15, "El teléfono es demasiado largo")),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.email("El email no es válido").optional()),
  }),
  fulfillment: z.enum(["pickup", "delivery"], { error: "Elegí retiro o envío" }),
  delivery: deliverySchema.optional(),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elegí un día"),
  slot_start: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Elegí un horario"),
  slot_end: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Elegí un horario"),
  payment_method: z.enum(["cash", "transfer"], { error: "Elegí cómo vas a pagar" }),
  card_message: optionalText(300),
  customer_notes: optionalText(500),
  items: z.array(orderItemSchema).min(1, "Tu pedido está vacío").max(20, "Máximo 20 productos por pedido"),
  // Honeypot: los bots lo completan, las personas no lo ven.
  website: z.string().max(0).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.fulfillment === "delivery" && !v.delivery) {
      ctx.addIssue({ code: "custom", path: ["delivery", "zone_id"], message: "Completá los datos de entrega" });
    }
  })
  // Si es retiro, los datos de envío no viajan.
  .transform((v) => (v.fulfillment === "pickup" ? { ...v, delivery: undefined } : v));

export type CheckoutInput = z.input<typeof checkoutSchema>;
