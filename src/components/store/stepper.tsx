"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** − cantidad + con botones de 40 px (cómodos en el celular). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
  size = "md",
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  size?: "sm" | "md";
}) {
  const btn = cn(
    "flex items-center justify-center rounded-full border bg-background transition-colors hover:bg-muted active:scale-95 disabled:pointer-events-none disabled:opacity-40",
    size === "md" ? "size-10" : "size-8",
  );
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Quitar ${label}`}>
        <Minus className="size-4" />
      </button>
      <span className={cn("text-center font-semibold tabular-nums", size === "md" ? "w-8 text-lg" : "w-6")} aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Agregar ${label}`}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
