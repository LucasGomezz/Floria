import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";

export default function PlatformHome() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <div className="space-y-5">
        <p className="text-sm font-medium tracking-widest text-primary uppercase">{APP_NAME}</p>
        <h1 className="text-5xl leading-[1.05] sm:text-6xl">
          Las flores de hoy,
          <br />
          <span className="italic text-primary">sin preguntar por WhatsApp.</span>
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Cada florería carga su stock del día en dos minutos. Sus clientes ven los ramos disponibles, arman el
          suyo y lo retiran o lo reciben en casa.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/rosas-del-sur" className={buttonVariants({ size: "lg", className: "h-12 px-6 text-base" })}>
          Ver una tienda de ejemplo
        </Link>
        <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline", className: "h-12 px-6 text-base" })}>
          Soy florería · Ingresar
        </Link>
      </div>
    </main>
  );
}
