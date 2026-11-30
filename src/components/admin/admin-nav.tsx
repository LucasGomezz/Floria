"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Flower, Flower2, Gift, Home, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Hoy", icon: Home, exact: true },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList },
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
export function AdminTabs({ newOrders = 0 }: { newOrders?: number }) {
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
            {item.href === "/admin/pedidos" && newOrders > 0 && <Badge n={newOrders} />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior en el celular. */
export function AdminBottomNav({ newOrders = 0 }: { newOrders?: number }) {
  const isActive = useActive();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      aria-label="Secciones del panel"
    >
      <ul className="grid grid-cols-6">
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
                <span className="relative">
                  <Icon className="size-5" aria-hidden />
                  {item.href === "/admin/pedidos" && newOrders > 0 && (
                    <span className="absolute -top-1.5 -right-2.5"><Badge n={newOrders} /></span>
                  )}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span
      className="ml-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4.5 font-semibold text-primary-foreground tabular-nums"
      aria-label={`${n} pedidos nuevos`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
