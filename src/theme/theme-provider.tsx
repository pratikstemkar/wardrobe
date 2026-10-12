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
import { themeStorage, type ThemeStorage } from "./theme-storage";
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

export interface ThemeProviderProps {
  children: ReactNode;
  /**
   * Persistence for the theme choice. Defaults to the in-memory Phase 1 stub;
   * the app passes the SQLite-backed storage once the database is open.
   */
  storage?: ThemeStorage;
}

export function ThemeProvider({ children, storage = themeStorage }: ThemeProviderProps) {
  const { colorScheme, setColorScheme } = useNativeWindColorScheme();
  const systemScheme = useSystemColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  // Push the user's preference into NativeWind so `dark:` variants (and the
  // `colorScheme` value) stay in sync everywhere.
  useEffect(() => {
    setColorScheme(mode);
  }, [mode, setColorScheme]);

  // Restore the persisted preference (SQLite-backed once Phase 2 is wired).
  useEffect(() => {
    let active = true;
    void storage.get().then((stored) => {
      if (active && stored) {
        setModeState(stored);
      }
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const scheme = resolveScheme(mode, colorScheme ?? systemScheme);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      void storage.set(next);
    },
    [storage],
  );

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
