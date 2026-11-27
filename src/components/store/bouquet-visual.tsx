import Image from "next/image";
import { cn } from "@/lib/utils";

/** Foto del ramo o, si no tiene, un degradé con los colores de su receta. */
export function BouquetVisual({
  photoUrl,
  colors,
  sizes,
  className,
  children,
}: {
  photoUrl: string | null;
  colors: (string | null)[];
  sizes: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [a, b, c] = colors.filter(Boolean) as string[];
  return (
    <div
      className={cn("relative overflow-hidden bg-secondary", className)}
      style={
        photoUrl
          ? undefined
          : {
              background: `radial-gradient(circle at 30% 30%, ${a ?? "var(--accent)"}66, transparent 60%),
                           radial-gradient(circle at 72% 62%, ${b ?? a ?? "var(--secondary)"}77, transparent 55%),
                           radial-gradient(circle at 40% 85%, ${c ?? b ?? a ?? "var(--secondary)"}55, transparent 50%),
                           var(--secondary)`,
            }
      }
    >
      {photoUrl && <Image src={photoUrl} alt="" fill sizes={sizes} className="object-cover" />}
      {children}
    </div>
  );
}
