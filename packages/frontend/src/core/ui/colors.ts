/** Relative luminance (WCAG) of a `#rgb` / `#rrggbb` color; undefined for anything else. */
function luminance(color: string): number | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Text color on a team or category color: white where it stays readable (contrast 3:1, enough for the bold labels
 * these are), else near-black, e.g. on yellow or any light color picked in the editor.
 */
export function textOn(background: string | undefined): string {
  const l = background ? luminance(background) : undefined;
  return l === undefined || 1.05 / (l + 0.05) >= 3 ? "#fff" : "#111";
}

/** `style` for a label on a colored background. */
export const onColor = (background: string | undefined) => ({ backgroundColor: background, color: textOn(background) });
