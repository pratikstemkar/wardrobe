import type { ClothingCategory } from "../types/enums";
import type { HistorySnapshotItem, OutfitHistoryEntry } from "../types/history";

/**
 * Pure helpers over the append-only wear log. They run in the Node test project
 * (no React Native / Expo imports) and derive everything from the denormalised
 * snapshot, so a garment's stats survive the item being deleted.
 */

/** One calendar day of wear history, entries newest first. */
export interface HistorySection {
  /** Local calendar date, `YYYY-MM-DD`. */
  date: string;
  entries: OutfitHistoryEntry[];
}

export interface ItemWearStat {
  id: string;
  name: string;
  category: ClothingCategory;
  imagePath: string;
  count: number;
  /** Most recent local date the item was worn, `YYYY-MM-DD`. */
  lastWornDate: string;
}

export interface ItemWearStats {
  count: number;
  lastWornDate: string | null;
}

export interface HistorySummary {
  /** Wear-log entries — a morning and an evening wear both count. */
  totalWears: number;
  /** Distinct calendar days with at least one wear. */
  daysWorn: number;
  /** Consecutive days ending today or yesterday (0 when neither has a wear). */
  currentStreak: number;
  mostWornItem: ItemWearStat | null;
}

function pad(value: number): string {
  return `${value}`.padStart(2, "0");
}

/** Shift a `YYYY-MM-DD` date by whole days, timezone-independent. */
function shiftDay(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** Newest entry first: later timestamp, then later id for a stable tie-break. */
function compareEntries(a: OutfitHistoryEntry, b: OutfitHistoryEntry): number {
  if (a.wornAt !== b.wornAt) return a.wornAt < b.wornAt ? 1 : -1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

/** Groups entries into calendar-day sections, newest day first. */
export function groupByDate(entries: readonly OutfitHistoryEntry[]): HistorySection[] {
  const byDate = new Map<string, OutfitHistoryEntry[]>();

  for (const entry of entries) {
    const bucket = byDate.get(entry.wornDate);
    if (bucket) {
      bucket.push(entry);
    } else {
      byDate.set(entry.wornDate, [entry]);
    }
  }

  return [...byDate.entries()]
    .map(([date, bucket]) => ({ date, entries: [...bucket].sort(compareEntries) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/**
 * Accumulates per-garment wear counts from the snapshots. An item worn twice in
 * the same entry is counted once (a composition cannot repeat a garment).
 */
export function wearStatsByItem(
  entries: readonly OutfitHistoryEntry[],
): Map<string, ItemWearStat> {
  const stats = new Map<string, ItemWearStat>();

  for (const entry of entries) {
    const seen = new Set<string>();
    for (const snapshot of entry.snapshot) {
      if (seen.has(snapshot.id)) continue;
      seen.add(snapshot.id);

      const existing = stats.get(snapshot.id);
      if (existing) {
        existing.count += 1;
        if (entry.wornDate > existing.lastWornDate) {
          existing.lastWornDate = entry.wornDate;
        }
      } else {
        stats.set(snapshot.id, {
          id: snapshot.id,
          name: snapshot.name,
          category: snapshot.category,
          imagePath: snapshot.imagePath,
          count: 1,
          lastWornDate: entry.wornDate,
        });
      }
    }
  }

  return stats;
}

/** Wear count and most recent wear date for a single garment. */
export function itemWearStats(
  entries: readonly OutfitHistoryEntry[],
  itemId: string,
): ItemWearStats {
  let count = 0;
  let lastWornDate: string | null = null;

  for (const entry of entries) {
    if (!entry.snapshot.some((snapshot) => snapshot.id === itemId)) continue;
    count += 1;
    if (lastWornDate === null || entry.wornDate > lastWornDate) {
      lastWornDate = entry.wornDate;
    }
  }

  return { count, lastWornDate };
}

/** How many times each saved outfit has been worn. */
export function wearCountsByOutfit(entries: readonly OutfitHistoryEntry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    counts.set(entry.outfitId, (counts.get(entry.outfitId) ?? 0) + 1);
  }
  return counts;
}

/** Header numbers for the History screen. `today` keeps the streak testable. */
export function historySummary(
  entries: readonly OutfitHistoryEntry[],
  today: string,
): HistorySummary {
  const days = new Set(entries.map((entry) => entry.wornDate));

  const yesterday = shiftDay(today, -1);
  let cursor: string | null = days.has(today) ? today : days.has(yesterday) ? yesterday : null;
  let currentStreak = 0;
  while (cursor !== null && days.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDay(cursor, -1);
  }

  let mostWornItem: ItemWearStat | null = null;
  for (const stat of wearStatsByItem(entries).values()) {
    if (
      mostWornItem === null ||
      stat.count > mostWornItem.count ||
      (stat.count === mostWornItem.count && stat.name < mostWornItem.name)
    ) {
      mostWornItem = stat;
    }
  }

  return {
    totalWears: entries.length,
    daysWorn: days.size,
    currentStreak,
    mostWornItem,
  };
}

export type { HistorySnapshotItem };
