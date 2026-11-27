/** Configuración de la plataforma. Cambiar acá el nombre o dominio provisorios. */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "Floria";
export const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000").toLowerCase();
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Segmentos de primer nivel que NO son tiendas (deben coincidir con el check de slug en la DB). */
export const RESERVED_SEGMENTS = new Set([
  "admin", "superadmin", "auth", "api", "login", "logout", "app", "www", "static",
  "public", "floria", "pedido", "pedidos", "ayuda", "soporte", "precios", "_next",
]);

export const ACTIVE_FLORIST_COOKIE = "floria_florist";
