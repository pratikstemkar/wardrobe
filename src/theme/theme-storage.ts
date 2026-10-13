import type { PaletteId } from "./palettes";

/**
 * In-memory fallback for theme persistence (used before the database is open
 * and in tests). The app swaps in the SQLite-backed storage at startup.
 */
export interface ThemeStorage {
  get(): Promise<PaletteId | null>;
  set(paletteId: PaletteId): Promise<void>;
}

let inMemoryPalette: PaletteId | null = null;

export const themeStorage: ThemeStorage = {
  async get() {
    return inMemoryPalette;
  },
  async set(paletteId) {
    inMemoryPalette = paletteId;
  },
};
