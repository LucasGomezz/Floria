"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMemberships } from "@/lib/auth";
import { ACTIVE_FLORIST_COOKIE } from "@/lib/config";

/** Cambia la florería activa (para usuarios que pertenecen a más de una). */
export async function switchFlorist(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("florist_id"));
  const memberships = await getMemberships();
  if (!memberships.some((m) => m.florist.id === id)) return;
  (await cookies()).set(ACTIVE_FLORIST_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/admin", "layout");
}
