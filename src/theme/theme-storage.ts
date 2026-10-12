import type { ThemeMode } from "./resolve-scheme";

/**
 * Temporary in-memory theme persistence (PLAN.md Phase 1).
 *
 * Phase 2 replaces this implementation with the SQLite settings repository
 * (`app_settings` key `theme.mode`) so the choice survives restarts. The
 * interface is already async to make that swap a drop-in change.
 */
export interface ThemeStorage {
  get(): Promise<ThemeMode | null>;
  set(mode: ThemeMode): Promise<void>;
}

let inMemoryMode: ThemeMode | null = null;

export const themeStorage: ThemeStorage = {
  async get() {
    return inMemoryMode;
  },
  async set(mode) {
    inMemoryMode = mode;
  },
};
