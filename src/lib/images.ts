"use client";

/**
 * Achica una foto del celular antes de subirla (las cámaras sacan 3–8 MB y el
 * bucket acepta hasta 5 MB). Devuelve un WebP de máximo `maxSide` px por lado.
 * Si el navegador no puede decodificarla (p. ej. HEIC fuera de Safari), devuelve
 * el archivo original.
 */
export async function compressImage(file: File, maxSide = 1400, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    // Safari viejo no exporta WebP y devuelve PNG: en ese caso, JPEG.
    if (blob && blob.type === "image/webp") return blob;
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    return jpeg && jpeg.size < file.size ? jpeg : file;
  } catch {
    return file;
  }
}
