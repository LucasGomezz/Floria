import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + mensaje de error/ayuda. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Input de pesos: teclado numérico, muestra "$" adelante. */
export function MoneyInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "inputMode">) {
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">$</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="h-10 w-full min-w-0 rounded-lg border border-input bg-transparent pr-3 pl-7 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm"
        {...props}
      />
    </div>
  );
}

/** Clases para un <select> nativo con el mismo look que Input. */
export const selectClass =
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";
