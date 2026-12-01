const DAY = 86_400_000;

/** "Activa hoy", "Hace 3 días", "Sin actividad". */
export function relativeActivity(at: string | null): string {
  if (!at) return "Sin actividad";
  const days = Math.floor((Date.now() - new Date(at).getTime()) / DAY);
  if (days <= 0) return "Activa hoy";
  if (days === 1) return "Activa ayer";
  if (days < 30) return `Hace ${days} días`;
  return `Desde el ${new Date(at).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}`;
}

export const formatDate = (at: string) =>
  new Date(at).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

/** timestamptz → "YYYY-MM-DD" en hora argentina (para <input type="date">). */
export const toDateInput = (at: string | null) =>
  at ? new Date(at).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }) : "";
