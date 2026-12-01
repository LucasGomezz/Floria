"use client";

import { useActionState, useRef, startTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions";

/**
 * Formulario de configuración: corre el action, avisa con un toast y le pasa
 * los errores por campo a los hijos. Se envía con onSubmit (no con action=) para
 * que React no vacíe los campos cuando hay un error de validación.
 */
export function SettingsForm({
  action,
  submitLabel = "Guardar cambios",
  resetOnSuccess = false,
  onSuccess,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (res: Extract<ActionState, { ok: true }>) => void;
  children: (errors: Record<string, string>) => React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      toast.success(res.message ?? "Guardado");
      if (resetOnSuccess) form.current?.reset();
      onSuccess?.(res);
    } else if (res) toast.error(res.error);
    return res;
  }, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="space-y-5"
      noValidate
    >
      {children(errors)}
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border bg-background p-4 sm:p-5">
      <div>
        <h2 className="font-sans text-base font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}
