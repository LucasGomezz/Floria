/**
 * Vista previa del ramo: un círculo por tallo, ubicados en espiral (filotaxis),
 * con el color de cada flor. Es decorativa, pero ayuda a "ver" la combinación.
 */
export function BouquetPreview({ stems, wrapColor }: { stems: { color: string | null; qty: number }[]; wrapColor?: string }) {
  const colors = stems.flatMap((s) => Array.from({ length: s.qty }, () => s.color ?? "#d9d4cc"));
  // Intercalar colores para que no queden en bloques
  const mixed = colors
    .map((c, i) => ({ c, k: (i * 0.618033988749895) % 1 }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c)
    .slice(0, 80);
  const n = mixed.length;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const spread = 7.2;
  const r = n > 40 ? 6.5 : 8;

  return (
    <svg viewBox="-60 -60 120 140" className="mx-auto h-56 w-auto" role="img" aria-label={`Vista previa con ${colors.length} flores`}>
      {/* Envoltorio */}
      <path d="M -38 6 L 0 78 L 38 6 Z" fill={wrapColor ?? "var(--secondary)"} opacity={wrapColor ? 0.9 : 0.6} />
      <path d="M -3 40 L -6 76 M 3 40 L 6 76 M 0 40 L 0 78" stroke="#6b8f5e" strokeWidth="2" />
      {mixed.map((c, i) => {
        const d = spread * Math.sqrt(i + 0.5);
        const a = i * golden;
        return (
          <circle
            key={i}
            cx={Math.cos(a) * d}
            cy={Math.sin(a) * d * 0.8 - 4}
            r={r}
            fill={c}
            stroke="rgba(0,0,0,0.12)"
            strokeWidth="0.8"
          />
        );
      })}
      {n === 0 && (
        <text x="0" y="0" textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.5">
          Tu ramo
        </text>
      )}
    </svg>
  );
}
