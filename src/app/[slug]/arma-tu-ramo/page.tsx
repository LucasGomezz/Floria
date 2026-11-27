import { Suspense } from "react";
import { notFound } from "next/navigation";
import { StoreSkeleton } from "@/components/skeletons";
import { StoreTopBar } from "@/components/store/store-top-bar";
import { getExtras, getFlowersToday } from "@/lib/store-data";
import { getStorefront, isActiveStorefront } from "@/lib/tenant";
import { Builder } from "./builder";

export const metadata = { title: "Armá tu ramo" };

export default function BuildPage(props: PageProps<"/[slug]/arma-tu-ramo">) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <BuildContent {...props} />
    </Suspense>
  );
}

async function BuildContent({ params }: PageProps<"/[slug]/arma-tu-ramo">) {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store || !isActiveStorefront(store)) notFound();
  const [flowers, extras] = await Promise.all([getFlowersToday(store.id), getExtras(store.id)]);

  return (
    <>
      <StoreTopBar slug={slug} name={store.name} />
      <Builder
        slug={slug}
        flowers={flowers}
        extras={extras}
        minFlowers={store.settings.min_flowers}
        maxFlowers={store.settings.max_flowers}
      />
    </>
  );
}
