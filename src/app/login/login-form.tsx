"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink, signInWithPassword } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, undefined);
  const [mlState, mlAction, mlPending] = useActionState(sendMagicLink, undefined);

  const state = mode === "password" ? pwState : mlState;
  const pending = mode === "password" ? pwPending : mlPending;

  return (
    <form action={mode === "password" ? pwAction : mlAction} className="space-y-5">
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required className="h-12 text-base" />
      </div>

      {mode === "password" && (
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-12 text-base" />
        </div>
      )}

      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state?.success && <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">{state.success}</p>}

      <Button type="submit" disabled={pending} className="h-12 w-full text-base">
        {pending ? "Un momento…" : mode === "password" ? "Ingresar" : "Mandarme un link"}
      </Button>

      <button
        type="button"
        onClick={() => setMode(mode === "password" ? "magic" : "password")}
        className="w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {mode === "password" ? "Prefiero recibir un link por email" : "Ingresar con contraseña"}
      </button>
    </form>
  );
}
