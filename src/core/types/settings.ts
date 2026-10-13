import { z } from "zod";

import { colorIdSchema } from "../color/palette";
import { occasionSchema, patternSchema } from "./enums";

/** `app_settings` keys (DATA_MODEL §4). */
export const SETTINGS_KEYS = {
  themeMode: "theme.mode",
  themePalette: "theme.palette",
  stylePreferences: "prefs.style",
  seasonPreferences: "prefs.season",
  todayPlan: "today.plan",
  engineConfig: "engine.config",
  backupMeta: "backup.meta",
} as const;

export type SettingKey = (typeof SETTINGS_KEYS)[keyof typeof SETTINGS_KEYS];

export const stylePreferencesSchema = z.object({
  preferredColors: z.array(colorIdSchema).default([]),
  dislikedColors: z.array(colorIdSchema).default([]),
  occasions: z.array(occasionSchema).default([]),
  formalityBias: z.number().int().min(-1).max(1).default(0),
  preferredPatterns: z.array(patternSchema).default([]),
});

export type StylePreferences = z.infer<typeof stylePreferencesSchema>;

export function defaultStylePreferences(): StylePreferences {
  return stylePreferencesSchema.parse({});
}

export const seasonPreferencesSchema = z.object({
  hemisphere: z.enum(["north", "south"]).default("north"),
  mode: z.enum(["auto", "spring", "summer", "autumn", "winter"]).default("auto"),
});

export type SeasonPreferences = z.infer<typeof seasonPreferencesSchema>;

export function defaultSeasonPreferences(): SeasonPreferences {
  return seasonPreferencesSchema.parse({});
}

/**
 * Per-day plan for the Today screen. `nonce` is incremented by Regenerate and
 * `occasion` is the user's choice for the day, so relaunching shows the same
 * outfits.
 */
export const todayPlanSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nonce: z.number().int().min(0).default(0),
  occasion: occasionSchema.default("casual"),
});

export type TodayPlan = z.infer<typeof todayPlanSchema>;
