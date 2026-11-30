"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/client";

/**
 * Seguimiento en vivo: la base publica cada cambio de estado o de pago en el
 * canal Broadcast "order:<token>" (el token es el secreto). Al llegar, se
 * vuelve a pedir la página para mostrar el estado nuevo.
 */
export function OrderLive({ token }: { token: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`order:${token}`)
      .on("broadcast", { event: "status_changed" }, ({ payload }) => {
        const status = (payload as { status?: OrderStatus }).status;
        if (status) toast(`Tu pedido: ${STATUS_LABEL[status]}`);
        router.refresh();
      })
      .subscribe();

    // Si la pestaña estuvo en segundo plano (el celular bloqueado), al volver se actualiza.
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [token, router]);

  return null;
}
