"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, selectClass } from "@/components/admin/field";
import { Section, SettingsForm } from "@/components/admin/settings-form";
import { ROOT_DOMAIN } from "@/lib/config";
import { formatARS } from "@/lib/format";
import { BRAND_COLORS, readableForeground } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { slugify, suggestPrefix } from "@/lib/validation/platform";
import { createFlorist } from "../actions";

type Plan = { id: string; name: string; price_monthly: number };

export function NewFloristForm({ plans }: { plans: Plan[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  // El link y el prefijo se sugieren a partir del nombre hasta que se editan a mano.
  const [slug, setSlug] = useState<string | null>(null);
  const [prefix, setPrefix] = useState<string | null>(null);
  const [color, setColor] = useState(BRAND_COLORS[0]);

  const shownSlug = slug ?? slugify(name);
  const shownPrefix = prefix ?? (name ? suggestPrefix(name) : "");

  return (
    <SettingsForm
      action={createFlorist}
      submitLabel="Crear e invitar"
      onSuccess={(res) => res.id && router.push(`/superadmin/${res.id}`)}
    >
      {(errors) => (
        <>
          <Section title="Florería">
            <Field label="Nombre" htmlFor="f-name" error={errors.name}>
              <Input id="f-name" name="name" value={name} onChange={(e) => setName(e.target.value)} className="h-10" autoFocus maxLength={80} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <Field label="Link de la tienda" htmlFor="f-slug" error={errors.slug} hint={`${ROOT_DOMAIN}/${shownSlug || "…"}`}>
                <Input
                  id="f-slug"
                  name="slug"
                  value={shownSlug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  className="h-10"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={48}
                  aria-invalid={Boolean(errors.slug)}
                />
              </Field>
              <Field label="Prefijo pedidos" htmlFor="f-prefix" error={errors.order_prefix} hint={`${shownPrefix || "FL"}-0001`}>
                <Input
                  id="f-prefix"
                  name="order_prefix"
                  value={shownPrefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
                  className="h-10 font-mono uppercase"
                  maxLength={4}
                  aria-invalid={Boolean(errors.order_prefix)}
                />
              </Field>
            </div>
            <Field label="Color" error={errors.primary_color} hint="La florería lo puede cambiar después desde su configuración.">
              <input type="hidden" name="primary_color" value={color} />
              <div className="flex flex-wrap items-center gap-2">
                {BRAND_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    className={cn("flex size-9 items-center justify-center rounded-full", color === c && "ring-2 ring-ring ring-offset-2")}
                    style={{ backgroundColor: c, color: readableForeground(c) }}
                  >
                    {color === c && <Check className="size-4" />}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Plan" htmlFor="f-plan" error={errors.plan_id}>
              <select id="f-plan" name="plan_id" defaultValue={plans[0]?.id ?? ""} className={selectClass}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.price_monthly ? `${formatARS(p.price_monthly)} por mes` : "Gratis"}
                  </option>
                ))}
              </select>
            </Field>
          </Section>

          <Section title="Dueño o dueña" description="Le llega un email para entrar y elegir su contraseña. Si ya tiene cuenta, se le suma esta florería.">
            <Field label="Email" htmlFor="f-email" error={errors.owner_email}>
              <Input id="f-email" name="owner_email" type="email" inputMode="email" autoComplete="off" className="h-10" aria-invalid={Boolean(errors.owner_email)} />
            </Field>
            <Field label="Nombre (opcional)" htmlFor="f-owner" error={errors.owner_name}>
              <Input id="f-owner" name="owner_name" className="h-10" maxLength={80} />
            </Field>
          </Section>
        </>
      )}
    </SettingsForm>
  );
}
