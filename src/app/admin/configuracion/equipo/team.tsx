"use client";

import { useState, useTransition } from "react";
import { Loader2, Send, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectClass } from "@/components/admin/field";
import { Section, SettingsForm } from "@/components/admin/settings-form";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { MEMBER_ROLES, ROLE_LABEL } from "@/lib/validation/platform";
import { changeMemberRole, inviteMember, removeMember, resendMemberInvite } from "./actions";

type Member = {
  membership_id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: (typeof MEMBER_ROLES)[number];
  pending: boolean;
};

function notify(res: ActionState) {
  if (res?.ok) toast.success(res.message);
  else if (res) toast.error(res.error);
}

export function TeamManager({
  members,
  me,
  slots,
}: {
  members: Member[];
  me: string;
  slots: { plan: string | null; limit: number | null; used: number };
}) {
  const full = slots.limit !== null && slots.used >= slots.limit;

  return (
    <div className="space-y-5">
      <Section
        title="Personas con acceso"
        description="Los dueños ven todo, incluida la configuración. El equipo maneja stock, catálogo y pedidos."
      >
        <ul className="divide-y rounded-xl border">
          {members.map((m) => (
            <MemberRow key={m.membership_id} member={m} isMe={m.user_id === me} />
          ))}
        </ul>
      </Section>

      {/* key: al llenarse el cupo se vuelve a montar con "Dueño/a" como rol por defecto */}
      <SettingsForm key={String(full)} action={inviteMember} submitLabel="Invitar" resetOnSuccess>
        {(errors) => (
          <Section
            title="Invitar a alguien"
            description={
              slots.limit === null
                ? "Le llega un email para elegir su contraseña y entrar al panel."
                : `Tu plan${slots.plan ? ` ${slots.plan}` : ""} incluye ${slots.limit === 1 ? "1 persona" : `${slots.limit} personas`} de equipo (además de los dueños). Usás ${slots.used}.`
            }
          >
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
              <Field label="Email" htmlFor="inv-email" error={errors.email}>
                <Input id="inv-email" name="email" type="email" inputMode="email" autoComplete="off" className="h-10" aria-invalid={Boolean(errors.email)} />
              </Field>
              <Field label="Rol" htmlFor="inv-role" error={errors.role}>
                <select id="inv-role" name="role" defaultValue={full ? "owner" : "staff"} className={selectClass}>
                  <option value="staff" disabled={full}>{ROLE_LABEL.staff}{full ? " (cupo lleno)" : ""}</option>
                  <option value="owner">{ROLE_LABEL.owner}</option>
                </select>
              </Field>
            </div>
            {full && <p className="text-sm text-muted-foreground">Llegaste al límite de tu plan. Para sumar más personas, escribinos para cambiar de plan.</p>}
          </Section>
        )}
      </SettingsForm>
    </div>
  );
}

function MemberRow({ member: m, isMe }: { member: Member; isMe: boolean }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const res = await fn();
      notify(res);
      if (res?.ok) setConfirming(false);
    });

  return (
    <li className={cn("space-y-2 p-3", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {m.full_name || m.email}
            {isMe && <span className="font-normal text-muted-foreground"> (vos)</span>}
          </p>
          <p className="truncate text-sm text-muted-foreground">{m.email}</p>
        </div>
        {m.pending && <Badge variant="outline" className="text-amber-700">Invitación pendiente</Badge>}
        {isMe ? (
          <Badge variant="secondary">{ROLE_LABEL[m.role]}</Badge>
        ) : (
          <div className="flex items-center gap-1">
            <select
              aria-label={`Rol de ${m.email}`}
              value={m.role}
              disabled={pending}
              onChange={(e) => run(() => changeMemberRole(m.membership_id, e.target.value))}
              className={cn(selectClass, "w-auto")}
            >
              {MEMBER_ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABEL[r]}</option>
              ))}
            </select>
            {m.pending && (
              <Button variant="ghost" size="icon-lg" className="size-10" aria-label="Reenviar invitación" title="Reenviar invitación" disabled={pending}
                onClick={() => run(() => resendMemberInvite(m.membership_id))}>
                <Send />
              </Button>
            )}
            <Button variant="ghost" size="icon-lg" aria-label={`Quitar a ${m.email}`} title="Quitar" disabled={pending}
              onClick={() => setConfirming((v) => !v)} className="size-10 text-destructive">
              <UserMinus />
            </Button>
          </div>
        )}
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl bg-destructive/5 p-3">
          <p className="mr-auto text-sm">Deja de tener acceso al panel. Los pedidos y el historial no se tocan.</p>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>Volver</Button>
          <Button variant="destructive" size="sm" disabled={pending} onClick={() => run(() => removeMember(m.membership_id))}>
            {pending && <Loader2 className="animate-spin" />} Sí, quitar
          </Button>
        </div>
      )}
    </li>
  );
}
