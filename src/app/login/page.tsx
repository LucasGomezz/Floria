import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { safeNext } from "@/lib/validation/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

const ERRORS: Record<string, string> = {
  "sin-floreria": "Tu usuario no está asociado a ninguna florería. Pedile al dueño que te invite.",
  "link-invalido": "El link expiró o ya se usó. Pedí uno nuevo.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-2 text-center">
        <Link href="/" className="text-sm font-medium tracking-widest text-primary uppercase">{APP_NAME}</Link>
        <h1 className="text-3xl">Ingresá a tu florería</h1>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next, error } = (await searchParams) as { next?: string; error?: string };
  if (!error && (await getUser())) redirect(safeNext(next));
  return (
    <>
      {error && ERRORS[error] && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{ERRORS[error]}</p>
      )}
      <LoginForm next={next} />
    </>
  );
}
