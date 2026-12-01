import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_NAME, SITE_URL } from "@/lib/config";
import { sendEmail } from "@/lib/notifications/email";

export type InviteResult =
  | { ok: true; userId: string; kind: "invited" | "existing" }
  | { ok: false; error: string };

/**
 * Consigue el usuario para sumarlo a una florería:
 *   - si no tiene cuenta: lo invita (email de Supabase → /auth/confirm → elegir contraseña);
 *   - si tiene una invitación sin aceptar: se la reenvía;
 *   - si ya tiene cuenta activa: no hace falta invitarlo (se le avisa con `notifyAdded`).
 * Usa la secret key: solo se llama desde Server Actions que ya validaron permisos.
 */
export async function inviteOrFindUser(opts: {
  email: string;
  fullName?: string;
  floristName: string;
  invitedBy?: string;
}): Promise<InviteResult> {
  const admin = createAdminClient();
  const { data: existingId, error: lookupError } = await admin.rpc("admin_user_id_by_email", { p_email: opts.email });
  if (lookupError) {
    console.error("[invite] lookup", lookupError);
    return { ok: false, error: "No pudimos buscar el email. Probá de nuevo." };
  }

  if (existingId) {
    const { data } = await admin.auth.admin.getUserById(existingId);
    if (data.user?.email_confirmed_at) return { ok: true, userId: existingId, kind: "existing" };
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(opts.email, {
    data: {
      ...(opts.fullName ? { full_name: opts.fullName } : {}),
      florist_name: opts.floristName,
      ...(opts.invitedBy ? { invited_by: opts.invitedBy } : {}),
    },
  });
  if (error || !data.user) {
    console.error("[invite]", error);
    return {
      ok: false,
      error:
        error?.status === 429
          ? "Se mandaron demasiadas invitaciones seguidas. Esperá un rato y probá de nuevo."
          : "No pudimos mandar la invitación. Revisá el email y probá de nuevo.",
    };
  }
  return { ok: true, userId: data.user.id, kind: "invited" };
}

/** Reenvía la invitación a alguien que todavía no la aceptó. */
export async function resendInvite(userId: string, floristName: string): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  const user = data.user;
  if (!user?.email) return { ok: false, error: "No encontramos a esa persona" };
  if (user.email_confirmed_at) return { ok: false, error: "Esa persona ya aceptó la invitación" };
  const res = await inviteOrFindUser({ email: user.email, floristName });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}

/** Aviso para quien ya tenía cuenta y lo sumaron a otra florería (no recibe la invitación de Supabase). */
export async function notifyAdded(opts: { email: string; floristName: string; role: "owner" | "staff" }) {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const roleText = opts.role === "owner" ? "como dueño/a" : "al equipo";
  const href = `${SITE_URL}/login?next=/admin`;
  const subject = `Te sumaron a ${opts.floristName}`;
  const lead = `Ya podés manejar ${opts.floristName} desde el panel. Entrá con tu cuenta de siempre y elegí la florería arriba de todo.`;
  try {
    await sendEmail({
      to: opts.email,
      subject,
      text: `${subject} ${roleText}.\n\n${lead}\n\n${href}`,
      html: `<!doctype html><html lang="es"><body style="margin:0;background:#faf8f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#222">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;padding:32px"><tr><td>
      <p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px;color:#b4536f">${esc(APP_NAME)}</p>
      <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:28px;font-weight:normal">${esc(subject)}</h1>
      <p style="margin:0;font-size:16px;line-height:1.5">Te sumaron ${roleText}. ${esc(lead)}</p>
      <p style="margin:28px 0 8px"><a href="${href}" style="display:inline-block;background:#b4536f;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:600">Ir al panel</a></p>
    </td></tr></table>
  </td></tr></table></body></html>`,
    });
  } catch (e) {
    // El alta ya quedó hecha: si el aviso falla, no la deshacemos.
    console.error("[invite] notifyAdded", e);
  }
}
