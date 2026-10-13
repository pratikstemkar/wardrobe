import { SETTINGS_KEYS } from "@/core/types/settings";
import { isPaletteId, type PaletteId } from "@/theme/palettes";
import type { ThemeStorage } from "@/theme/theme-storage";

import type { SettingsRepository } from "./repositories";

/**
 * Persists the chosen colour scheme in `app_settings` (key `theme.palette`),
 * replacing the in-memory stub so the selection survives restarts.
 */
export function createSettingsThemeStorage(settings: SettingsRepository): ThemeStorage {
  return {
    async get() {
      const stored = await settings.get<unknown>(SETTINGS_KEYS.themePalette);
      return isPaletteId(stored) ? (stored as PaletteId) : null;
    },
    async set(paletteId) {
      await settings.set(SETTINGS_KEYS.themePalette, paletteId);
    },
  };
}
