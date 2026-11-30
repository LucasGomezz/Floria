import "server-only";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string | null };
export type SendResult = { status: "sent"; id?: string } | { status: "skipped"; reason: string };

const FROM = process.env.EMAIL_FROM ?? "Floria <pedidos@floria.app>";

/**
 * Proveedor de email intercambiable:
 *   - RESEND_API_KEY → Resend (producción)
 *   - MAILPIT_URL    → Mailpit de Supabase local (desarrollo: http://127.0.0.1:55324)
 *   - ninguno        → no se envía (queda "skipped" en el outbox)
 * Tira error si el proveedor falla, para que el despachador reintente.
 */
export async function sendEmail(email: Email): Promise<SendResult> {
  if (process.env.RESEND_API_KEY) return sendWithResend(email);
  if (process.env.MAILPIT_URL) return sendWithMailpit(email);
  return { status: "skipped", reason: "Sin proveedor de email configurado" };
}

async function sendWithResend(email: Email): Promise<SendResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      reply_to: email.replyTo ?? undefined,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { id?: string };
  return { status: "sent", id: data.id };
}

async function sendWithMailpit(email: Email): Promise<SendResult> {
  const match = FROM.match(/^(.*)<(.+)>$/);
  const res = await fetch(`${process.env.MAILPIT_URL}/api/v1/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Name: match?.[1]?.trim() ?? "", Email: match?.[2] ?? FROM },
      To: [{ Email: email.to }],
      ReplyTo: email.replyTo ? [{ Email: email.replyTo }] : undefined,
      Subject: email.subject,
      HTML: email.html,
      Text: email.text,
    }),
  });
  if (!res.ok) throw new Error(`Mailpit ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { ID?: string };
  return { status: "sent", id: data.ID };
}
