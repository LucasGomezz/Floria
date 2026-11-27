import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ROOT_DOMAIN, RESERVED_SEGMENTS } from "@/lib/config";

/**
 * Proxy (ex middleware) de Floria.
 *
 * 1. Multi-tenant por host (preparado para el futuro):
 *    - floria.app/rosas-del-sur      → tal cual (modo actual, por path)
 *    - rosas-del-sur.floria.app/...  → reescribe a /rosas-del-sur/...
 *    - www.rosasdelsur.com.ar/...    → busca el dominio en florist_domains y reescribe
 * 2. Refresca la sesión de Supabase y protege /admin y /superadmin.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";
  const isPlatformRoute = RESERVED_SEGMENTS.has(firstSegment);

  // --- 1. Tenant por host ----------------------------------------------------
  if (!isPlatformRoute) {
    const slug = await slugFromHost(request.headers.get("host"));
    if (slug) {
      // Los links internos de la tienda ya llevan /<slug>: no duplicarlo.
      if (pathname === `/${slug}` || pathname.startsWith(`/${slug}/`)) return NextResponse.next();
      const url = request.nextUrl.clone();
      url.pathname = `/${slug}${pathname === "/" ? "" : pathname}`;
      return NextResponse.rewrite(url);
    }
  }

  // --- 2. Sesión (solo donde hace falta, la tienda pública no la necesita) ----
  const needsAuth = firstSegment === "admin" || firstSegment === "superadmin";
  const touchesAuth = needsAuth || firstSegment === "auth" || firstSegment === "login";
  if (!touchesAuth) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);

  if (needsAuth && !isLoggedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }

  // /superadmin: cortar acá a quien no es admin de plataforma (RLS: cada uno ve solo su fila).
  if (firstSegment === "superadmin") {
    const { data: admin } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", data!.claims.sub)
      .maybeSingle();
    if (!admin) return NextResponse.redirect(new URL("/admin", request.url));
  }

  return response;
}

// --- Resolución de host → slug ------------------------------------------------

const domainCache = new Map<string, { slug: string | null; expires: number }>();
const DOMAIN_TTL_MS = 5 * 60 * 1000;

async function slugFromHost(rawHost: string | null): Promise<string | null> {
  if (!rawHost) return null;
  const host = rawHost.toLowerCase();
  const root = ROOT_DOMAIN;

  // Dominio principal, previews de Vercel y desarrollo local: modo por path
  if (
    host === root ||
    host === `www.${root}` ||
    host.endsWith(".vercel.app") ||
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1")
  ) {
    return null;
  }

  // Subdominio: <slug>.floria.app
  if (host.endsWith(`.${root}`)) {
    const sub = host.slice(0, -(root.length + 1));
    return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(sub) && !RESERVED_SEGMENTS.has(sub) ? sub : null;
  }

  // Dominio propio: lookup en la DB (con cache corto en memoria)
  const cached = domainCache.get(host);
  if (cached && cached.expires > Date.now()) return cached.slug;

  let slug: string | null = null;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/resolve_domain`, {
      method: "POST",
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_hostname: host.split(":")[0] }),
    });
    if (res.ok) slug = (await res.json()) as string | null;
  } catch {
    slug = null;
  }
  domainCache.set(host, { slug, expires: Date.now() + DOMAIN_TTL_MS });
  return slug;
}

export const config = {
  matcher: [
    // Todo salvo estáticos e imágenes
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
};
