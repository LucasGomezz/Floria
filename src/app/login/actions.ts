"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/config";
import { magicLinkSchema, passwordLoginSchema, safeNext, setPasswordSchema } from "@/lib/validation/auth";

export type FormState = { error?: string; success?: string } | undefined;

export async function signInWithPassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordLoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: "Email o contraseña incorrectos" };

  redirect(safeNext(parsed.data.next));
}

export async function sendMagicLink(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = magicLinkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const next = safeNext(parsed.data.next);
  await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: false, // solo usuarios invitados
      emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  // Misma respuesta exista o no el usuario (no revelamos qué emails están registrados)
  return { success: "Si tu email está registrado, te mandamos un link para ingresar. Revisá tu casilla." };
}

export async function setPassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = setPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "No pudimos guardar la contraseña. Pedí un link nuevo e intentá otra vez." };

  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
