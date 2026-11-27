"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flower, Flower2, Gift, Home, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Hoy", icon: Home, exact: true },
  { href: "/admin/stock", label: "Stock", icon: Package },
  { href: "/admin/ramos", label: "Ramos", icon: Flower2 },
  { href: "/admin/flores", label: "Flores", icon: Flower },
  { href: "/admin/extras", label: "Extras", icon: Gift },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
}

/** Pestañas arriba en escritorio. */
export function AdminTabs() {
  const isActive = useActive();
  return (
    <nav className="mx-auto hidden max-w-5xl gap-1 px-4 sm:flex" aria-label="Secciones del panel">
      {ITEMS.map((item) => {
        const active = isActive(item.href, "exact" in item && item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "border-b-2 px-3 py-2.5 text-sm transition-colors",
              active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior en el celular. */
export function AdminBottomNav() {
  const isActive = useActive();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      aria-label="Secciones del panel"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active = isActive(item.href, "exact" in item && item.exact);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px]",
                  active ? "font-medium text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
