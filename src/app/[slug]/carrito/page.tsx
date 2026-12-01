import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StoreSkeleton } from "@/components/skeletons";
import { StoreTopBar } from "@/components/store/store-top-bar";
import { createPublicClient } from "@/lib/supabase/public";
import { getStorefront, isActiveStorefront } from "@/lib/tenant";
import { Checkout, type Slot } from "./checkout";

export const metadata = { title: "Tu pedido", robots: { index: false } };

export default function CartPage(props: PageProps<"/[slug]/carrito">) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <CartContent {...props} />
    </Suspense>
  );
}

async function CartContent({ params }: PageProps<"/[slug]/carrito">) {
  const { slug } = await params;
  const store = await getStorefront(slug);
  if (!store || !isActiveStorefront(store)) notFound();

  await connection();
  const { data: slots } = await createPublicClient().rpc("get_slots", { p_florist_id: store.id });

  return (
    <>
      <StoreTopBar slug={slug} name={store.name} showCart={false} />
      <Checkout
        slug={slug}
        today={store.today}
        slots={(slots ?? []) as Slot[]}
        paymentMethods={store.settings.payment_methods.filter((m) => m !== "mercadopago") as ("cash" | "transfer")[]}
        minOrder={store.settings.min_order_amount}
        delivery={{ enabled: store.settings.delivery_enabled, zones: store.delivery_zones }}
        pickup={{
          address: store.address ? `${store.address}${store.city ? `, ${store.city}` : ""}` : null,
          instructions: store.settings.pickup_instructions,
        }}
      />
    </>
  );
}
