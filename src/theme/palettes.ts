import type { Palette } from "./tokens";

/**
 * Colour schemes for the whole app. Each palette is a single fixed look (no
 * separate light/dark toggle): pick the flavour you want directly. `appearance`
 * only drives chrome that the OS renders for us (status bar, native controls).
 */
export type Appearance = "light" | "dark";

export interface PaletteTheme {
  id: PaletteId;
  /** Display name shown in the theme picker. */
  name: string;
  /** Grouping label, e.g. "Catppuccin". */
  family: string;
  appearance: Appearance;
  colors: Palette;
}

export const PALETTE_IDS = [
  "warm",
  "warm-dark",
  "catppuccin-latte",
  "catppuccin-frappe",
  "catppuccin-macchiato",
  "catppuccin-mocha",
  "dracula-alucard",
  "dracula",
  "nord-light",
  "nord",
  "gruvbox-light",
  "gruvbox-dark",
  "rose-pine-dawn",
  "rose-pine",
  "solarized-light",
  "solarized-dark",
  "tokyo-night-day",
  "tokyo-night",
] as const;

export type PaletteId = (typeof PALETTE_IDS)[number];

export const DEFAULT_PALETTE_ID: PaletteId = "warm";

const theme = (
  id: PaletteId,
  name: string,
  family: string,
  appearance: Appearance,
  colors: Palette,
): PaletteTheme => ({ id, name, family, appearance, colors });

export const PALETTES: Record<PaletteId, PaletteTheme> = {
  warm: theme("warm", "Warm", "Wardrobe", "light", {
    background: "#FAF7F2",
    foreground: "#1C1917",
    card: "#FFFFFF",
    muted: "#F3EFE8",
    mutedForeground: "#6B6660",
    border: "#E5DFD5",
    primary: "#B98420",
    primaryForeground: "#FFFFFF",
    destructive: "#C2482F",
    success: "#4E7A3D",
  }),
  "warm-dark": theme("warm-dark", "Warm Dark", "Wardrobe", "dark", {
    background: "#121110",
    foreground: "#F5F1EA",
    card: "#1C1B1A",
    muted: "#262524",
    mutedForeground: "#A8A29E",
    border: "#33302D",
    primary: "#D9A441",
    primaryForeground: "#121110",
    destructive: "#E0654F",
    success: "#7FA66A",
  }),

  "catppuccin-latte": theme("catppuccin-latte", "Latte", "Catppuccin", "light", {
    background: "#EFF1F5",
    foreground: "#4C4F69",
    card: "#FFFFFF",
    muted: "#E6E9EF",
    mutedForeground: "#6C6F85",
    border: "#CCD0DA",
    primary: "#8839EF",
    primaryForeground: "#FFFFFF",
    destructive: "#D20F39",
    success: "#40A02B",
  }),
  "catppuccin-frappe": theme("catppuccin-frappe", "Frappé", "Catppuccin", "dark", {
    background: "#303446",
    foreground: "#C6D0F5",
    card: "#292C3C",
    muted: "#414559",
    mutedForeground: "#A5ADCE",
    border: "#51576D",
    primary: "#CA9EE6",
    primaryForeground: "#232634",
    destructive: "#E78284",
    success: "#A6D189",
  }),
  "catppuccin-macchiato": theme("catppuccin-macchiato", "Macchiato", "Catppuccin", "dark", {
    background: "#24273A",
    foreground: "#CAD3F5",
    card: "#1E2030",
    muted: "#363A4F",
    mutedForeground: "#A5ADCB",
    border: "#494D64",
    primary: "#C6A0F6",
    primaryForeground: "#181926",
    destructive: "#ED8796",
    success: "#A6DA95",
  }),
  "catppuccin-mocha": theme("catppuccin-mocha", "Mocha", "Catppuccin", "dark", {
    background: "#1E1E2E",
    foreground: "#CDD6F4",
    card: "#181825",
    muted: "#313244",
    mutedForeground: "#A6ADC8",
    border: "#45475A",
    primary: "#CBA6F7",
    primaryForeground: "#11111B",
    destructive: "#F38BA8",
    success: "#A6E3A1",
  }),

  "dracula-alucard": theme("dracula-alucard", "Alucard", "Dracula", "light", {
    background: "#FFFBEB",
    foreground: "#1F1F1F",
    card: "#FFFFFF",
    muted: "#F2EEDA",
    mutedForeground: "#6C664B",
    border: "#DDD7C0",
    primary: "#644AC9",
    primaryForeground: "#FFFBEB",
    destructive: "#CB3A2A",
    success: "#14710A",
  }),
  dracula: theme("dracula", "Dracula", "Dracula", "dark", {
    background: "#282A36",
    foreground: "#F8F8F2",
    card: "#343746",
    muted: "#44475A",
    mutedForeground: "#A6B0D8",
    border: "#44475A",
    primary: "#BD93F9",
    primaryForeground: "#282A36",
    destructive: "#FF5555",
    success: "#50FA7B",
  }),

  "nord-light": theme("nord-light", "Nord Light", "Nord", "light", {
    background: "#ECEFF4",
    foreground: "#2E3440",
    card: "#FFFFFF",
    muted: "#E5E9F0",
    mutedForeground: "#4C566A",
    border: "#D8DEE9",
    primary: "#5E81AC",
    primaryForeground: "#FFFFFF",
    destructive: "#BF616A",
    success: "#A3BE8C",
  }),
  nord: theme("nord", "Nord", "Nord", "dark", {
    background: "#2E3440",
    foreground: "#ECEFF4",
    card: "#3B4252",
    muted: "#434C5E",
    mutedForeground: "#9AA5B8",
    border: "#4C566A",
    primary: "#88C0D0",
    primaryForeground: "#2E3440",
    destructive: "#BF616A",
    success: "#A3BE8C",
  }),

  "gruvbox-light": theme("gruvbox-light", "Gruvbox Light", "Gruvbox", "light", {
    background: "#FBF1C7",
    foreground: "#3C3836",
    card: "#F2E5BC",
    muted: "#EBDBB2",
    mutedForeground: "#7C6F64",
    border: "#D5C4A1",
    primary: "#AF3A03",
    primaryForeground: "#FBF1C7",
    destructive: "#9D0006",
    success: "#79740E",
  }),
  "gruvbox-dark": theme("gruvbox-dark", "Gruvbox Dark", "Gruvbox", "dark", {
    background: "#282828",
    foreground: "#EBDBB2",
    card: "#3C3836",
    muted: "#504945",
    mutedForeground: "#A89984",
    border: "#504945",
    primary: "#FE8019",
    primaryForeground: "#282828",
    destructive: "#FB4934",
    success: "#B8BB26",
  }),

  "rose-pine-dawn": theme("rose-pine-dawn", "Dawn", "Rosé Pine", "light", {
    background: "#FAF4ED",
    foreground: "#575279",
    card: "#FFFAF3",
    muted: "#F2E9E1",
    mutedForeground: "#797593",
    border: "#DFDAD9",
    primary: "#D7827E",
    primaryForeground: "#FFFAF3",
    destructive: "#B4637A",
    success: "#286983",
  }),
  "rose-pine": theme("rose-pine", "Rosé Pine", "Rosé Pine", "dark", {
    background: "#191724",
    foreground: "#E0DEF4",
    card: "#1F1D2E",
    muted: "#26233A",
    mutedForeground: "#908CAA",
    border: "#403D52",
    primary: "#EBBCBA",
    primaryForeground: "#191724",
    destructive: "#EB6F92",
    success: "#31748F",
  }),

  "solarized-light": theme("solarized-light", "Solarized Light", "Solarized", "light", {
    background: "#FDF6E3",
    foreground: "#586E75",
    card: "#EEE8D5",
    muted: "#EEE8D5",
    mutedForeground: "#839496",
    border: "#DDD6C1",
    primary: "#268BD2",
    primaryForeground: "#FDF6E3",
    destructive: "#DC322F",
    success: "#859900",
  }),
  "solarized-dark": theme("solarized-dark", "Solarized Dark", "Solarized", "dark", {
    background: "#002B36",
    foreground: "#EEE8D5",
    card: "#073642",
    muted: "#0A3D4A",
    mutedForeground: "#93A1A1",
    border: "#0F4A57",
    primary: "#268BD2",
    primaryForeground: "#FDF6E3",
    destructive: "#DC322F",
    success: "#859900",
  }),

  "tokyo-night-day": theme("tokyo-night-day", "Day", "Tokyo Night", "light", {
    background: "#E1E2E7",
    foreground: "#3760BF",
    card: "#FFFFFF",
    muted: "#D0D5E3",
    mutedForeground: "#6172B0",
    border: "#C4C8DA",
    primary: "#2E7DE9",
    primaryForeground: "#FFFFFF",
    destructive: "#F52A65",
    success: "#587539",
  }),
  "tokyo-night": theme("tokyo-night", "Tokyo Night", "Tokyo Night", "dark", {
    background: "#1A1B26",
    foreground: "#C0CAF5",
    card: "#1F2335",
    muted: "#292E42",
    mutedForeground: "#565F89",
    border: "#3B4261",
    primary: "#7AA2F7",
    primaryForeground: "#1A1B26",
    destructive: "#F7768E",
    success: "#9ECE6A",
  }),
};

/** Ordered for the picker (groups stay together, light before dark). */
export const PALETTE_LIST: readonly PaletteTheme[] = PALETTE_IDS.map((id) => PALETTES[id]);

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === "string" && (PALETTE_IDS as readonly string[]).includes(value);
}

/** Palette for an id, falling back to the default for unknown values. */
export function paletteTheme(id: PaletteId | null | undefined): PaletteTheme {
  return id && isPaletteId(id) ? PALETTES[id] : PALETTES[DEFAULT_PALETTE_ID];
}

export function paletteColors(id: PaletteId | null | undefined): Palette {
  return paletteTheme(id).colors;
}

/**
 * Fixed, theme-independent colours for the image editor's preview. They show
 * how a cut-out will look on a neutral backdrop, so they deliberately don't
 * follow the active palette.
 */
export const EDITOR_COLORS = {
  checkerLight: "#EBEBEB",
  checkerDark: "#CDCDCD",
  backdropLight: "#FFFFFF",
  backdropDark: "#1A1A1A",
  /** Brush cursor ring (drawn twice for contrast on any photo). */
  cursorOuter: "#000000",
  cursorInner: "#FFFFFF",
  /** Handle fill/outline and the busy scrim. */
  handleOutline: "#FFFFFF",
  scrim: "rgba(0,0,0,0.35)",
  cropDim: "rgba(0,0,0,0.45)",
} as const;

export type EditorBackdrop = "checker" | "light" | "dark";
