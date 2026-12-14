export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Returns black or white text, whichever reads better on the given color. */
export function readableTextOn(hex: string): "#ffffff" | "#111111" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return luminance > 0.4 ? "#111111" : "#ffffff";
}

/** CSS variables that recolor the CRM with the company's brand colors. */
export function brandCssVars(primary: string | null, accent: string | null): Record<string, string> {
  if (!primary || !HEX_COLOR.test(primary)) return {};
  const second = accent && HEX_COLOR.test(accent) ? accent : primary;
  return {
    "--primary": primary,
    "--primary-foreground": readableTextOn(primary),
    "--ring": primary,
    "--accent": `color-mix(in oklch, ${second} 14%, white)`,
    "--accent-foreground": `color-mix(in oklch, ${second} 70%, black)`,
    "--sidebar-primary": second,
    "--sidebar-primary-foreground": readableTextOn(second),
    "--sidebar-ring": primary,
    "--chart-1": primary,
    "--chart-2": second,
  };
}

export const BRAND_FONTS = ["Montserrat", "Inter", "Poppins", "Roboto", "Lato", "Open Sans", "Nunito", "Playfair Display", "Merriweather", "Raleway"] as const;
export type BrandFont = (typeof BRAND_FONTS)[number];
export const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp);base64,/;
export const LOGO_MAX_LENGTH = 400_000;

export function fontStack(font: string | null | undefined): string | null {
  if (!font || !(BRAND_FONTS as readonly string[]).includes(font)) return null;
  return `"${font}", ui-sans-serif, system-ui, sans-serif`;
}

/** Loads a whitelisted Google font once in the browser. */
export function loadBrandFont(font: string | null | undefined) {
  if (typeof document === "undefined" || !fontStack(font)) return;
  const id = `brand-font-${font!.replace(/\s/g, "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font!)}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(link);
}
