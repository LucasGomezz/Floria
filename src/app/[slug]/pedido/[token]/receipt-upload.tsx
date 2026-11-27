"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { compressImage } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";
import { confirmReceipt, createReceiptUpload } from "./actions";

export function ReceiptUpload({ token, uploaded }: { token: string; uploaded: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(uploaded);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const body = file.type === "application/pdf" ? file : await compressImage(file, 1800, 0.85);
      const type = body.type || file.type;
      if (body.size > 8 * 1024 * 1024) throw new Error("El archivo pesa más de 8 MB");

      const prep = await createReceiptUpload(token, type);
      if (!prep.ok) throw new Error(prep.error);
      const { error } = await createClient()
        .storage.from("payment-receipts")
        .uploadToSignedUrl(prep.path, prep.uploadToken, body, { contentType: type });
      if (error) throw new Error("No se pudo subir el archivo");
      const res = await confirmReceipt(token, prep.path);
      if (!res.ok) throw new Error(res.error);
      setDone(true);
      toast.success("¡Comprobante enviado! La florería lo va a revisar.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir el comprobante");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onChange={(e) => handle(e.target.files?.[0])}
        aria-label="Comprobante de transferencia"
      />
      {done && (
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="size-4" /> Comprobante recibido
        </p>
      )}
      <Button type="button" variant={done ? "ghost" : "default"} size="lg" className="w-full" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        {done ? "Subir otro comprobante" : "Subir comprobante"}
      </Button>
    </div>
  );
}
