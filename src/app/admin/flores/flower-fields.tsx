"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, MoneyInput } from "@/components/admin/field";
import { PhotoInput } from "@/components/admin/photo-input";
import { FLOWER_COLORS } from "@/lib/validation/catalog";
import { cn } from "@/lib/utils";

export type FlowerDefaults = {
  name?: string;
  color_name?: string | null;
  color_hex?: string | null;
  base_price?: number;
  photo_url?: string | null;
};

/** Campos compartidos entre el alta rápida (stock) y la edición de flores. */
export function FlowerFields({
  floristId,
  defaults = {},
  errors = {},
  onUploadingChange,
}: {
  floristId: string;
  defaults?: FlowerDefaults;
  errors?: Record<string, string>;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [colorName, setColorName] = useState(defaults.color_name ?? "");
  const [colorHex, setColorHex] = useState(defaults.color_hex ?? "");

  return (
    <>
      <Field label="Nombre" htmlFor="flower-name" error={errors.name}>
        <Input id="flower-name" name="name" defaultValue={defaults.name} placeholder="Rosa, Tulipán, Lisianthus…" className="h-10" autoComplete="off" required />
      </Field>

      <Field label="Color" error={errors.color_hex ?? errors.color_name} hint="Tocá uno o escribilo">
        <div className="flex flex-wrap gap-2">
          {FLOWER_COLORS.map((c) => {
            const selected = colorHex === c.hex && colorName === c.name;
            return (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={c.name}
                aria-pressed={selected}
                onClick={() => {
                  setColorName(selected ? "" : c.name);
                  setColorHex(selected ? "" : c.hex);
                }}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full border shadow-xs transition-transform active:scale-95",
                  selected && "ring-2 ring-ring ring-offset-2",
                )}
                style={{ backgroundColor: c.hex }}
              >
                {selected && <Check className="size-4 mix-blend-difference text-white" />}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Input
            name="color_name"
            value={colorName}
            onChange={(e) => setColorName(e.target.value)}
            placeholder="Nombre del color"
            className="h-10"
            maxLength={30}
          />
          <input
            type="color"
            aria-label="Elegir otro color"
            value={colorHex || "#cccccc"}
            onChange={(e) => setColorHex(e.target.value)}
            className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border bg-transparent p-1"
          />
          <input type="hidden" name="color_hex" value={colorHex} />
        </div>
      </Field>

      <Field label="Precio por tallo" htmlFor="flower-price" error={errors.base_price} hint="Es el precio base; el del día se cambia en Stock">
        <MoneyInput id="flower-price" name="base_price" defaultValue={defaults.base_price ?? ""} placeholder="2500" required />
      </Field>

      <Field label="Foto" error={errors.photo_url}>
        <PhotoInput floristId={floristId} folder="flowers" defaultValue={defaults.photo_url} onUploadingChange={onUploadingChange} />
      </Field>
    </>
  );
}
