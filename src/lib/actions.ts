import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";

/** Respuesta estándar de los Server Actions de formularios. */
export type ActionState =
  | { ok: true; message?: string; id?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | null;

/** Convierte errores de Zod en { campo: primer mensaje }. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

export function invalid(error: z.ZodError): ActionState {
  return { ok: false, error: "Revisá los campos marcados", fieldErrors: zodFieldErrors(error) };
}

/**
 * Traduce errores de Postgres a mensajes para el usuario.
 * Las funciones de negocio usan private.fail(): errcode P0001 con el mensaje ya en castellano.
 */
export function dbErrorMessage(error: PostgrestError | null | undefined): string {
  if (!error) return "Algo salió mal. Probá de nuevo.";
  switch (error.code) {
    case "P0001":
      return error.message;
    case "42501":
      return "No tenés permiso para hacer esto.";
    case "23505":
      return "Ya existe uno con esos datos.";
    case "23503":
      return "Hay datos relacionados que no pertenecen a tu florería o ya no existen.";
    case "23514":
      return "Algún valor no es válido.";
    default:
      console.error("[db]", error);
      return "Algo salió mal. Probá de nuevo.";
  }
}
