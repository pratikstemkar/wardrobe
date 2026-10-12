import { comboKey } from "../learning";
import type { ClothingItem } from "../types/clothing";
import type { OutfitHistoryEntry } from "../types/history";
import {
  defaultSeasonPreferences,
  defaultStylePreferences,
  type SeasonPreferences,
  type StylePreferences,
} from "../types/settings";

import type {
  Clock,
  LearnedWeightMap,
  PreferencesProvider,
  RecentWearMap,
  WardrobeProvider,
} from "./types";

export function emptyRecentWear(): RecentWearMap {
  return { combos: new Map(), items: new Map() };
}

/**
 * Derives recency from wear history: a combo key per worn outfit plus a
 * last-worn date per item. Uses the history snapshot, so it stays correct even
 * after items are deleted (DATA_MODEL §outfit_history).
 */
export function buildRecentWearFromHistory(
  entries: readonly OutfitHistoryEntry[],
): RecentWearMap {
  const combos = new Map<string, string>();
  const items = new Map<string, string>();

  for (const entry of entries) {
    const ids = entry.snapshot.map((snapshot) => snapshot.id);
    if (ids.length === 0) continue;

    const key = comboKey(ids);
    const existingCombo = combos.get(key);
    if (!existingCombo || entry.wornDate > existingCombo) {
      combos.set(key, entry.wornDate);
    }

    for (const id of ids) {
      const existingItem = items.get(id);
      if (!existingItem || entry.wornDate > existingItem) {
        items.set(id, entry.wornDate);
      }
    }
  }

  return { combos, items };
}

export function createStaticWardrobeProvider(
  items: readonly ClothingItem[],
  recentWear: RecentWearMap = emptyRecentWear(),
): WardrobeProvider {
  return {
    async availableItems() {
      return items.filter((item) => item.status === "available");
    },
    async recentWear() {
      return recentWear;
    },
  };
}

export interface StaticPreferences {
  style?: Partial<StylePreferences>;
  season?: Partial<SeasonPreferences>;
  learnedWeights?: LearnedWeightMap;
}

export function createStaticPreferencesProvider(
  options: StaticPreferences = {},
): PreferencesProvider {
  const style: StylePreferences = { ...defaultStylePreferences(), ...options.style };
  const season: SeasonPreferences = { ...defaultSeasonPreferences(), ...options.season };
  const learnedWeights = options.learnedWeights ?? new Map<string, number>();

  return {
    async style() {
      return style;
    },
    async season() {
      return season;
    },
    async learnedWeights() {
      return learnedWeights;
    },
  };
}

export function fixedClock(todayLocal: string): Clock {
  return { todayLocal: () => todayLocal };
}
