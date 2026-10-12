import { SETTINGS_KEYS } from "@/core/types/settings";
import type { ThemeMode } from "@/theme/resolve-scheme";
import type { ThemeStorage } from "@/theme/theme-storage";

import type { SettingsRepository } from "./repositories";

const THEME_MODES: readonly string[] = ["light", "dark", "system"];

function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === "string" && THEME_MODES.includes(value);
}

/**
 * Persists the theme choice in `app_settings` (key `theme.mode`), replacing the
 * Phase 1 in-memory stub so the selection survives restarts.
 */
export function createSettingsThemeStorage(settings: SettingsRepository): ThemeStorage {
  return {
    async get() {
      const stored = await settings.get<unknown>(SETTINGS_KEYS.themeMode);
      return isThemeMode(stored) ? stored : null;
    },
    async set(mode) {
      await settings.set(SETTINGS_KEYS.themeMode, mode);
    },
  };
}
