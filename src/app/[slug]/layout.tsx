import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StoreSkeleton } from "@/components/skeletons";
import { getStorefront, isActiveStorefront } from "@/lib/tenant";
import { brandStyle } from "@/lib/theme";

export async function generateMetadata({ params }: LayoutProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store) return {};
  return {
    title: { default: store.name, template: `%s · ${store.name}` },
    description: isActiveStorefront(store) ? store.description ?? undefined : undefined,
  };
}

// Layout síncrono: el slug se resuelve dentro del Suspense (Cache Components).
export default function StoreLayout({ children, params }: LayoutProps<"/[slug]">) {
  return (
    <>
      <Suspense fallback={<StoreSkeleton />}>
        <StoreShell params={params}>{children}</StoreShell>
      </Suspense>
      {/* La tienda es dinámica a propósito (stock en vivo): habilita metadata por slug. */}
      <Suspense>
        <DynamicMarker />
      </Suspense>
    </>
  );
}

async function DynamicMarker() {
  await connection();
  return null;
}

async function StoreShell({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store) notFound();

  return (
    <div style={brandStyle(store.primary_color)} className="flex min-h-full flex-1 flex-col">
      {isActiveStorefront(store) ? children : <Unavailable name={store.name} />}
    </div>
  );
}

function Unavailable({ name }: { name: string }) {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <p className="text-5xl">🌿</p>
      <h1 className="text-3xl">{name}</h1>
      <p className="text-muted-foreground">Esta tienda no está disponible en este momento. Volvé a visitarnos pronto.</p>
    </main>
  );
}
