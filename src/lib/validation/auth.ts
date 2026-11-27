import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Ingresá un email válido");

export const passwordLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Ingresá tu contraseña"),
  next: z.string().optional(),
});

export const magicLinkSchema = z.object({
  email: emailSchema,
  next: z.string().optional(),
});

export const setPasswordSchema = z
  .object({
    password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Las contraseñas no coinciden", path: ["confirm"] });

/** Evita open redirects: solo rutas internas. */
export function safeNext(next: string | null | undefined, fallback = "/admin"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
