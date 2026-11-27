import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <p className="text-6xl">🥀</p>
      <h1 className="text-3xl">No encontramos esta página</h1>
      <p className="text-muted-foreground">Puede que el link esté mal escrito o que la florería ya no exista.</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>Volver al inicio</Link>
    </main>
  );
}
