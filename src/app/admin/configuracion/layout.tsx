import { SettingsTabs } from "./tabs";

export const metadata = { title: { default: "Configuración", template: "%s · Configuración" } };

export default function SettingsLayout({ children }: LayoutProps<"/admin/configuracion">) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-3xl">Configuración</h1>
        <p className="text-sm text-muted-foreground">Solo la ven los dueños de la florería.</p>
      </div>
      <SettingsTabs />
      {children}
    </div>
  );
}
