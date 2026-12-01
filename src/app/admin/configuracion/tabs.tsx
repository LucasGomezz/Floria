"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/configuracion", label: "Tienda" },
  { href: "/admin/configuracion/horarios", label: "Horarios" },
  { href: "/admin/configuracion/pedidos", label: "Pedidos y pago" },
  { href: "/admin/configuracion/envios", label: "Envíos" },
  { href: "/admin/configuracion/equipo", label: "Equipo" },
] as const;

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Secciones de configuración">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border bg-background px-4 py-2 text-sm transition-colors",
              active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
