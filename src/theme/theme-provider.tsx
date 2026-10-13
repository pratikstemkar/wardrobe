import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme as useNativeWindColorScheme, vars } from "nativewind";

import {
  DEFAULT_PALETTE_ID,
  paletteTheme,
  type Appearance,
  type PaletteId,
  type PaletteTheme,
} from "./palettes";
import { themeStorage, type ThemeStorage } from "./theme-storage";
import { themeVarsFor, type Palette } from "./tokens";

export interface ThemeContextValue {
  /** Id of the active colour scheme. */
  paletteId: PaletteId;
  /** Active scheme metadata (name, family, appearance). */
  palette: PaletteTheme;
  /** Light/dark appearance of the active scheme, for native chrome. */
  appearance: Appearance;
  /** Literal palette values, for APIs that need real colours (StatusBar, nav). */
  colors: Palette;
  /** NativeWind style object carrying the CSS variables for the active palette. */
  vars: Record<string, string>;
  setPaletteId: (id: PaletteId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: ReactNode;
  /**
   * Persistence for the palette choice. Defaults to the in-memory stub; the app
   * passes the SQLite-backed storage once the database is open.
   */
  storage?: ThemeStorage;
}

export function ThemeProvider({ children, storage = themeStorage }: ThemeProviderProps) {
  const { setColorScheme } = useNativeWindColorScheme();
  const [paletteId, setPaletteIdState] = useState<PaletteId>(DEFAULT_PALETTE_ID);

  // Restore the persisted palette once storage is available.
  useEffect(() => {
    let active = true;
    void storage.get().then((stored) => {
      if (active && stored) setPaletteIdState(stored);
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const palette = paletteTheme(paletteId);

  // Keep NativeWind's colour scheme in sync so any `dark:` variants resolve.
  useEffect(() => {
    setColorScheme(palette.appearance);
  }, [palette.appearance, setColorScheme]);

  const setPaletteId = useCallback(
    (next: PaletteId) => {
      setPaletteIdState(next);
      void storage.set(next);
    },
    [storage],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      paletteId,
      palette,
      appearance: palette.appearance,
      colors: palette.colors,
      vars: vars(themeVarsFor(palette.colors)),
      setPaletteId,
    }),
    [paletteId, palette, setPaletteId],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside a ThemeProvider.");
  }
  return context;
}
