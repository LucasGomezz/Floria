"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

/**
 * Escucha los pedidos de la florería activa por Supabase Realtime (postgres_changes,
 * filtrado por RLS). Pedido nuevo → campanita + aviso + refresco (el contador del
 * menú se recalcula en el servidor). Cambios de otros miembros → refresco.
 */
export function OrdersLive({ floristId }: { floristId: string }) {
  const router = useRouter();
  const audio = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Los navegadores solo dejan sonar audio después de una interacción: se "desbloquea" con el primer toque.
    const unlock = () => {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    const refreshSoon = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };

    (async () => {
      // El token del usuario tiene que llegar a Realtime antes de suscribirse (RLS).
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(`florist-orders:${floristId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "orders", filter: `florist_id=eq.${floristId}` },
          (payload) => {
            const o = payload.new as { id: string; code: string; customer_name: string };
            chime(audio.current);
            toast.success(`Nuevo pedido ${o.code}`, {
              description: o.customer_name,
              duration: 10_000,
              action: { label: "Ver", onClick: () => router.push(`/admin/pedidos/${o.id}`) },
            });
            refreshSoon();
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "orders", filter: `florist_id=eq.${floristId}` },
          refreshSoon,
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      if (timer.current) clearTimeout(timer.current);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [floristId, router]);

  return null;
}

/** Dos notas cortas tipo campanita, generadas con Web Audio (sin archivos). */
function chime(ctx: AudioContext | null) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [880, 1318.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = now + i * 0.18;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.65);
  });
}
