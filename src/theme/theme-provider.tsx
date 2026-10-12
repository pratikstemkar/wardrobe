import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme as useSystemColorScheme } from "react-native";
import { useColorScheme as useNativeWindColorScheme, vars } from "nativewind";

import { resolveScheme, type ThemeMode, type ThemeScheme } from "./resolve-scheme";
import { themeStorage } from "./theme-storage";
import { paletteFor, themeVarsFor, type Palette } from "./tokens";

export interface ThemeContextValue {
  /** User preference: light, dark or follow the system. */
  mode: ThemeMode;
  /** Concrete scheme currently applied. */
  scheme: ThemeScheme;
  /** Literal palette values, for APIs that need real colours (StatusBar, nav). */
  colors: Palette;
  /** NativeWind style object carrying the CSS variables for the active scheme. */
  vars: Record<string, string>;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme, setColorScheme } = useNativeWindColorScheme();
  const systemScheme = useSystemColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  // Push the user's preference into NativeWind so `dark:` variants (and the
  // `colorScheme` value) stay in sync everywhere.
  useEffect(() => {
    setColorScheme(mode);
  }, [mode, setColorScheme]);

  // Restore the persisted preference (in-memory until Phase 2).
  useEffect(() => {
    let active = true;
    void themeStorage.get().then((stored) => {
      if (active && stored) {
        setModeState(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const scheme = resolveScheme(mode, colorScheme ?? systemScheme);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    void themeStorage.set(next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      scheme,
      colors: paletteFor(scheme),
      vars: vars(themeVarsFor(scheme)),
      setMode,
    }),
    [mode, scheme, setMode],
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
