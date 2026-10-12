import type { z } from "zod";

import { settingRowSchema } from "../row-schemas";
import type { RepositoryContext } from "./types";

export interface SettingsRepository {
  /** Reads and JSON-decodes a setting, optionally validating it with a schema. */
  get<T>(key: string, schema?: z.ZodType<T>): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  all(): Promise<Record<string, unknown>>;
}

export function createSettingsRepository(context: RepositoryContext): SettingsRepository {
  const { db, now } = context;

  const get = async <T>(key: string, schema?: z.ZodType<T>): Promise<T | null> => {
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = ?",
      [key],
    );
    if (!row) return null;

    let decoded: unknown;
    try {
      decoded = JSON.parse(row.value);
    } catch {
      return null;
    }

    if (!schema) return decoded as T;
    const result = schema.safeParse(decoded);
    return result.success ? result.data : null;
  };

  return {
    get,
    set: async (key, value) => {
      await db.runAsync(
        `INSERT INTO app_settings (key, value, updated_at) VALUES (?,?,?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, JSON.stringify(value ?? null), now()],
      );
    },
    remove: async (key) => {
      await db.runAsync("DELETE FROM app_settings WHERE key = ?", [key]);
    },
    all: async () => {
      const rows = await db.getAllAsync("SELECT key, value, updated_at FROM app_settings");
      const result: Record<string, unknown> = {};
      for (const row of rows) {
        const parsed = settingRowSchema.safeParse(row);
        if (!parsed.success) continue;
        try {
          result[parsed.data.key] = JSON.parse(parsed.data.value);
        } catch {
          // Skip values that are not valid JSON rather than failing the screen.
        }
      }
      return result;
    },
  };
}
