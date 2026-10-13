/**
 * Design tokens (ARCHITECTURE §9). Primitives and the CSS-variable bridge;
 * the concrete colour schemes live in `palettes.ts`.
 *
 * This module is intentionally platform-agnostic (no React Native imports) so
 * it can be unit tested in a plain Node environment.
 */

export interface Palette {
  background: string;
  foreground: string;
  card: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  destructive: string;
  success: string;
}

/** Maps palette keys to the CSS variable names used by tailwind.config.js. */
export const paletteCssVars: Record<keyof Palette, string> = {
  background: "--c-background",
  foreground: "--c-foreground",
  card: "--c-card",
  muted: "--c-muted",
  mutedForeground: "--c-muted-foreground",
  border: "--c-border",
  primary: "--c-primary",
  primaryForeground: "--c-primary-foreground",
  destructive: "--c-destructive",
  success: "--c-success",
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 28,
  full: 999,
} as const;

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 22,
  "2xl": 28,
  "3xl": 34,
} as const;

/**
 * Fixed layout metrics shared between the floating tab bar and the screen
 * shell, so the bar's footprint lives in exactly one place. `tabBarHeight` is
 * the visual height of the pill; `tabBarMargin` is the gap between the pill and
 * the screen edge (before the safe-area inset is added on top).
 */
export const layout = {
  tabBarHeight: 64,
  tabBarMargin: 12,
} as const;

/** Convert a `#RRGGBB` string into the space-separated RGB channels Tailwind expects. */
export function hexToChannels(hex: string): string {
  const value = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(value)) {
    throw new Error(`Invalid hex colour: ${hex}`);
  }
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

/**
 * Build the CSS variable map for a palette, e.g.
 * `{ "--c-background": "250 247 242", ... }`. Feed it to NativeWind's `vars()`.
 */
export function themeVarsFor(colors: Palette): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(paletteCssVars) as (keyof Palette)[]).map((key) => [
      paletteCssVars[key],
      hexToChannels(colors[key]),
    ]),
  );
}
