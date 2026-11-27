import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { SetPasswordForm } from "./form";

export const metadata: Metadata = { title: "Elegí tu contraseña" };

export default function NewPasswordPage() {
  return (
    <Suspense>
      <NewPassword />
    </Suspense>
  );
}

async function NewPassword() {
  if (!(await getUser())) redirect("/login?error=link-invalido");
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl">Elegí tu contraseña</h1>
        <p className="text-muted-foreground">La vas a usar para entrar desde el celular.</p>
      </div>
      <SetPasswordForm />
    </main>
  );
}
