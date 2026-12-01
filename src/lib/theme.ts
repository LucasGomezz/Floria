import type { CSSProperties } from "react";

/** Colores de marca sugeridos (configuración de la tienda y alta de florería). */
export const BRAND_COLORS = ["#b4536f", "#c0392b", "#d9822b", "#5b7a5a", "#2f6f73", "#3f5a8a", "#7a4e8a", "#8a6a4e", "#333333"];

/** Elige texto blanco o casi negro según el contraste con el color de marca (WCAG). */
export function readableForeground(hex: string): string {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrastWhite = 1.05 / (luminance + 0.05);
  const contrastDark = (luminance + 0.05) / 0.05;
  return contrastWhite >= 3 || contrastWhite >= contrastDark ? "#ffffff" : "#1f1a1c";
}

/** Variables CSS para tematizar una tienda con el color de la florería. */
export function brandStyle(primary: string | null | undefined): CSSProperties {
  const color = primary && /^#[0-9a-f]{6}$/i.test(primary) ? primary : "#b4536f";
  return { "--brand": color, "--brand-foreground": readableForeground(color) } as CSSProperties;
}
