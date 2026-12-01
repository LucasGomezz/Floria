"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/images";

type Props = {
  floristId: string;
  folder: "flowers" | "bouquets" | "extras" | "brand";
  name?: string;
  defaultValue?: string | null;
  onUploadingChange?: (uploading: boolean) => void;
  onChange?: (url: string | null) => void;
};

/**
 * Foto con cámara o galería. Comprime en el navegador, sube a Storage
 * (bucket "media", carpeta <florist_id>/<folder>/) y deja la URL pública en un
 * input oculto para que viaje con el formulario.
 */
export function PhotoInput({ floristId, folder, name = "photo_url", defaultValue, onUploadingChange, onChange }: Props) {
  const [url, setUrl] = useState<string | null>(defaultValue ?? null);
  const [uploading, setUploading] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const id = useId();

  function update(next: string | null) {
    setUrl(next);
    onChange?.(next);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const blob = await compressImage(file);
      const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
      const path = `${floristId}/${folder}/${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const { error } = await supabase.storage
        .from("media")
        .upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      update(supabase.storage.from("media").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      console.error(e);
      toast.error("No se pudo subir la foto. Probá con otra o más liviana.");
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
      if (cameraRef.current) cameraRef.current.value = "";
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name={name} value={url ?? ""} />
      <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
        {url ? (
          <Image src={url} alt="Foto" fill sizes="96px" className="object-cover" />
        ) : (
          <ImagePlus className="size-7 text-muted-foreground" aria-hidden />
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Loader2 className="size-6 animate-spin" aria-label="Subiendo foto" />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input
          ref={cameraRef}
          id={`${id}-camera`}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <input
          ref={galleryRef}
          id={`${id}-gallery`}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => cameraRef.current?.click()}>
          <Camera /> Sacar foto
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => galleryRef.current?.click()}>
            Galería
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => update(null)}>
              <X /> Quitar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
