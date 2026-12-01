import { Suspense } from "react";
import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageSkeleton } from "@/components/skeletons";
import { requireSuperAdmin } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { signOut } from "@/app/login/actions";

export const metadata = { title: { default: "Plataforma", template: "%s · Plataforma" } };

export default function SuperAdminLayout({ children }: LayoutProps<"/superadmin">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SuperAdminShell>{children}</SuperAdminShell>
    </Suspense>
  );
}

async function SuperAdminShell({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/superadmin" className="font-heading text-xl">
            {APP_NAME} <span className="text-sm text-muted-foreground">· plataforma</span>
          </Link>
          <div className="flex items-center gap-1">
            <Link href="/superadmin/nueva" className={buttonVariants({ size: "sm" })}>
              <Plus /> Nueva florería
            </Link>
            <form action={signOut}>
              <button type="submit" aria-label="Salir" className="rounded-full p-2.5 text-muted-foreground hover:bg-muted">
                <LogOut className="size-5" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
