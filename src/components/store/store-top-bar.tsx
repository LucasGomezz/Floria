import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CartButton } from "./cart-bar";

/** Encabezado compacto de las subpáginas de la tienda. */
export function StoreTopBar({ slug, name, back = `/${slug}`, showCart = true }: { slug: string; name: string; back?: string; showCart?: boolean }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-3">
        <Link href={back} className="rounded-full p-2.5 hover:bg-muted" aria-label="Volver">
          <ArrowLeft className="size-5" />
        </Link>
        <Link href={`/${slug}`} className="min-w-0 flex-1 truncate font-heading text-lg">
          {name}
        </Link>
        {showCart && <CartButton slug={slug} />}
      </div>
    </header>
  );
}
