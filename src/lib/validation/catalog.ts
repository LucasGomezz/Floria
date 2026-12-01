import { z } from "zod";

// --- Helpers para FormData ----------------------------------------------------

/** "12.500", "$ 12500", "12500" → 12500. Pesos enteros. */
export const pesos = (label = "el precio") =>
  z.preprocess(
    (v) => (v == null ? "" : String(v).replace(/\D/g, "")),
    z
      .string()
      .min(1, `Poné ${label}`)
      .transform(Number)
      .pipe(z.number().int().max(100_000_000, "Ese número es demasiado grande")),
  );

/** Switch / checkbox: "on" | "true" → true; ausente → false. */
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null),
    z.string().max(max, `Máximo ${max} caracteres`).nullable(),
  );

export const photoUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null),
  z.string().url("La foto no es válida").nullable(),
);

// --- Flores ---------------------------------------------------------------------

export const flowerSchema = z.object({
  name: z.string().trim().min(1, "Poné el nombre de la flor").max(60, "Máximo 60 caracteres"),
  color_name: optionalText(30),
  color_hex: z.preprocess(
    (v) => (typeof v === "string" && v !== "" ? v.toLowerCase() : null),
    z.string().regex(/^#[0-9a-f]{6}$/, "Color inválido").nullable(),
  ),
  base_price: pesos("el precio por tallo"),
  photo_url: photoUrl,
});
export type FlowerInput = z.infer<typeof flowerSchema>;

/** Alta rápida desde la pantalla de stock: además carga la cantidad de hoy. */
export const quickFlowerSchema = flowerSchema.extend({
  qty: z.preprocess(
    (v) => (v == null || v === "" ? 0 : Number(String(v).replace(/\D/g, ""))),
    z.number().int().min(0).max(100_000),
  ),
});

// --- Extras -----------------------------------------------------------------------

export const EXTRA_CATEGORIES = {
  wrapping: "Envoltorio",
  ribbon: "Cinta",
  card: "Tarjeta",
  box: "Caja",
  gift: "Regalo",
  other: "Otro",
} as const;
export type ExtraCategory = keyof typeof EXTRA_CATEGORIES;

export const extraSchema = z.object({
  name: z.string().trim().min(1, "Poné un nombre").max(60, "Máximo 60 caracteres"),
  category: z.enum(Object.keys(EXTRA_CATEGORIES) as [ExtraCategory, ...ExtraCategory[]], {
    error: "Elegí una categoría",
  }),
  description: optionalText(300),
  price: pesos(),
  // Vacío = no se controla stock
  stock: z.preprocess(
    (v) => (v == null || String(v).trim() === "" ? null : Number(String(v).replace(/\D/g, ""))),
    z.number().int().min(0).max(100_000).nullable(),
  ),
  photo_url: photoUrl,
});

// --- Ramos --------------------------------------------------------------------------

export const recipeItemSchema = z.object({
  flower_id: z.guid(),
  qty: z.number().int().min(1, "Mínimo 1").max(500),
});

export const bouquetSchema = z.object({
  id: z.guid().nullable(),
  name: z.string().trim().min(1, "Poné un nombre").max(80, "Máximo 80 caracteres"),
  description: optionalText(500),
  price: pesos(),
  photo_url: photoUrl,
  enabled_today: z.boolean(),
  track_stock: z.boolean(),
  active: z.boolean(),
  sort: z.number().int().min(0).max(9999),
  recipe: z.array(recipeItemSchema).min(1, "Agregá al menos una flor a la receta").max(30),
});
export type BouquetInput = z.input<typeof bouquetSchema>;

// --- Stock -------------------------------------------------------------------------

export const stockUpdateSchema = z
  .object({
    flower_id: z.guid(),
    delta: z.number().int().min(-100_000).max(100_000).optional(),
    available: z.number().int().min(0, "No puede ser negativo").max(100_000).optional(),
    price: z.number().int().min(0).max(100_000_000).optional(),
  })
  .refine((v) => v.delta !== undefined || v.available !== undefined || v.price !== undefined, {
    message: "No hay cambios",
  });
export type StockUpdate = z.infer<typeof stockUpdateSchema>;

/** Paleta rápida para elegir color con un toque desde el celular. */
export const FLOWER_COLORS: { name: string; hex: string }[] = [
  { name: "roja", hex: "#c0392b" },
  { name: "rosa", hex: "#e8a0b4" },
  { name: "fucsia", hex: "#c2185b" },
  { name: "blanca", hex: "#f5f1e8" },
  { name: "crema", hex: "#efe3c8" },
  { name: "amarilla", hex: "#f2c94c" },
  { name: "naranja", hex: "#e67e22" },
  { name: "salmón", hex: "#f0a58a" },
  { name: "lila", hex: "#b39ddb" },
  { name: "violeta", hex: "#6c3483" },
  { name: "celeste", hex: "#9ec9e8" },
  { name: "bordó", hex: "#7b1f2e" },
  { name: "verde", hex: "#7da27a" },
];
