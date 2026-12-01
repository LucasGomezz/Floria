"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/field";
import { PhotoInput } from "@/components/admin/photo-input";
import { ROOT_DOMAIN } from "@/lib/config";
import { readableForeground } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { saveStoreProfile } from "./actions";
import { Section, SettingsForm } from "./settings-form";

const BRAND_COLORS = ["#b4536f", "#c0392b", "#d9822b", "#5b7a5a", "#2f6f73", "#3f5a8a", "#7a4e8a", "#8a6a4e", "#333333"];

type Defaults = {
  name: string;
  slug: string;
  description: string | null;
  welcome_message: string | null;
  primary_color: string;
  logo_url: string | null;
  address: string | null;
  city: string | null;
  maps_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram?: string;
  facebook?: string;
  website?: string;
};

export function StoreProfileForm({ floristId, defaults: d }: { floristId: string; defaults: Defaults }) {
  const [color, setColor] = useState(d.primary_color);
  const [name, setName] = useState(d.name);
  const [logo, setLogo] = useState(d.logo_url);

  return (
    <SettingsForm action={saveStoreProfile}>
      {(errors) => (
        <>
          <Section title="Tu tienda" description={`Dirección: ${ROOT_DOMAIN}/${d.slug}`}>
            <Field label="Nombre" htmlFor="s-name" error={errors.name}>
              <Input id="s-name" name="name" value={name} onChange={(e) => setName(e.target.value)} className="h-10" required />
            </Field>
            <Field label="Descripción" htmlFor="s-desc" error={errors.description} hint="Aparece en Google y al compartir el link.">
              <Textarea id="s-desc" name="description" defaultValue={d.description ?? ""} rows={2} maxLength={300} />
            </Field>
            <Field label="Mensaje de bienvenida" htmlFor="s-welcome" error={errors.welcome_message} hint="Se ve arriba de todo en la tienda.">
              <Input id="s-welcome" name="welcome_message" defaultValue={d.welcome_message ?? ""} className="h-10" maxLength={200} />
            </Field>
          </Section>

          <Section title="Marca">
            <Field label="Logo" error={errors.logo_url}>
              <PhotoInput floristId={floristId} folder="brand" name="logo_url" defaultValue={d.logo_url} onChange={setLogo} />
            </Field>
            <Field label="Color principal" error={errors.primary_color} hint="Botones, títulos destacados y la inicial del logo.">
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
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  aria-label="Otro color"
                  className="h-9 w-12 cursor-pointer rounded-lg border bg-transparent p-1"
                />
                <input type="hidden" name="primary_color" value={color} />
              </div>
            </Field>
            {/* Vista previa */}
            <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
              <span
                className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full font-heading text-lg"
                style={{ backgroundColor: color, color: readableForeground(color) }}
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="absolute inset-0 size-full object-cover" />
                ) : (
                  name.charAt(0) || "?"
                )}
              </span>
              <span className="font-heading text-lg">{name || "Tu florería"}</span>
              <span
                className="ml-auto rounded-full px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: color, color: readableForeground(color) }}
              >
                Ver pedido
              </span>
            </div>
          </Section>

          <Section title="Dónde estás">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Dirección" htmlFor="s-address" error={errors.address}>
                <Input id="s-address" name="address" defaultValue={d.address ?? ""} placeholder="Gorriti 4521" className="h-10" />
              </Field>
              <Field label="Barrio / ciudad" htmlFor="s-city" error={errors.city}>
                <Input id="s-city" name="city" defaultValue={d.city ?? ""} placeholder="Palermo, CABA" className="h-10" />
              </Field>
            </div>
            <Field label="Link de Google Maps" htmlFor="s-maps" error={errors.maps_url} hint="Para el botón “Cómo llegar”.">
              <Input id="s-maps" name="maps_url" defaultValue={d.maps_url ?? ""} inputMode="url" className="h-10" />
            </Field>
          </Section>

          <Section title="Contacto y redes">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="WhatsApp" htmlFor="s-wa" error={errors.whatsapp} hint="Con característica. Lo usan los clientes para escribirte.">
                <Input id="s-wa" name="whatsapp" type="tel" inputMode="tel" defaultValue={d.whatsapp ?? ""} placeholder="11 5555 1234" className="h-10" />
              </Field>
              <Field label="Teléfono" htmlFor="s-phone" error={errors.phone}>
                <Input id="s-phone" name="phone" type="tel" defaultValue={d.phone ?? ""} className="h-10" />
              </Field>
              <Field label="Email" htmlFor="s-email" error={errors.email} hint="Acá te llegan los avisos de pedidos nuevos.">
                <Input id="s-email" name="email" type="email" defaultValue={d.email ?? ""} className="h-10" />
              </Field>
              <Field label="Instagram" htmlFor="s-ig" error={errors.instagram}>
                <Input id="s-ig" name="instagram" defaultValue={d.instagram ?? ""} placeholder="@tufloreria" className="h-10" />
              </Field>
              <Field label="Facebook" htmlFor="s-fb" error={errors.facebook}>
                <Input id="s-fb" name="facebook" defaultValue={d.facebook ?? ""} inputMode="url" className="h-10" />
              </Field>
              <Field label="Sitio web" htmlFor="s-web" error={errors.website}>
                <Input id="s-web" name="website" defaultValue={d.website ?? ""} inputMode="url" className="h-10" />
              </Field>
            </div>
          </Section>
        </>
      )}
    </SettingsForm>
  );
}
