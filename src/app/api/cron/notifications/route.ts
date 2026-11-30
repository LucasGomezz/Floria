import { NextResponse, type NextRequest } from "next/server";
import { dispatchNotifications } from "@/lib/notifications/dispatch";

/**
 * Reintentos del outbox. En Vercel: Cron Job con "Authorization: Bearer $CRON_SECRET".
 * Los envíos normales salen al instante (after() en las acciones); esto barre lo que falló.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const result = await dispatchNotifications(50);
  return NextResponse.json(result);
}
