import {
  newOutfitHistorySchema,
  type HistoryFilter,
  type NewOutfitHistoryInput,
  type OutfitHistoryEntry,
} from "@/core/types/history";

import { rowToHistoryEntry } from "../mappers";
import type { SqliteValue } from "../sql";
import type { RepositoryContext } from "./types";

const HISTORY_COLUMNS = `id, outfit_id, worn_date, worn_at, season, occasion, snapshot_json`;

export type { HistoryFilter };

export interface HistoryRepository {
  record(input: NewOutfitHistoryInput): Promise<OutfitHistoryEntry>;
  getById(id: string): Promise<OutfitHistoryEntry | null>;
  list(filter?: HistoryFilter): Promise<OutfitHistoryEntry[]>;
  listRecent(limit?: number): Promise<OutfitHistoryEntry[]>;
  /** Most recent wear timestamp for an outfit, or null if never worn. */
  lastWornAt(outfitId: string): Promise<string | null>;
  countWorn(outfitId: string): Promise<number>;
  /** Deletes a single wear-log entry. */
  remove(id: string): Promise<void>;
  /** Deletes the entire wear log. */
  clear(): Promise<void>;
  /** Total wear log entries (profile stats). */
  count(): Promise<number>;
}

export function createHistoryRepository(context: RepositoryContext): HistoryRepository {
  const { db, newId } = context;

  async function getById(id: string): Promise<OutfitHistoryEntry | null> {
    const row = await db.getFirstAsync(
      `SELECT ${HISTORY_COLUMNS} FROM outfit_history WHERE id = ?`,
      [id],
    );
    return row ? rowToHistoryEntry(row) : null;
  }

  return {
    getById,
    record: async (input: NewOutfitHistoryInput) => {
      const entry = newOutfitHistorySchema.parse(input);
      const id = newId();
      await db.runAsync(
        `INSERT INTO outfit_history (id, outfit_id, worn_date, worn_at, season, occasion, snapshot_json)
         VALUES (?,?,?,?,?,?,?)`,
        [
          id,
          entry.outfitId,
          entry.wornDate,
          entry.wornAt,
          entry.season ?? null,
          entry.occasion ?? null,
          JSON.stringify(entry.snapshot),
        ],
      );
      const created = await getById(id);
      if (!created) {
        throw new Error("History entry could not be read back after insert.");
      }
      return created;
    },
    list: async (filter?: HistoryFilter) => {
      const clauses: string[] = [];
      const params: SqliteValue[] = [];
      if (filter?.from) {
        clauses.push("worn_date >= ?");
        params.push(filter.from);
      }
      if (filter?.to) {
        clauses.push("worn_date <= ?");
        params.push(filter.to);
      }
      if (filter?.occasion) {
        clauses.push("occasion = ?");
        params.push(filter.occasion);
      }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
      const limit = filter?.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : "";

      const rows = await db.getAllAsync(
        `SELECT ${HISTORY_COLUMNS} FROM outfit_history${where} ORDER BY worn_date DESC, worn_at DESC, id DESC${limit}`,
        params,
      );
      return rows.map(rowToHistoryEntry);
    },
    listRecent: async (limit = 20) => {
      const rows = await db.getAllAsync(
        `SELECT ${HISTORY_COLUMNS} FROM outfit_history ORDER BY worn_at DESC, id DESC LIMIT ?`,
        [Math.max(1, Math.floor(limit))],
      );
      return rows.map(rowToHistoryEntry);
    },
    lastWornAt: async (outfitId: string) => {
      const row = await db.getFirstAsync<{ last_worn: string | null }>(
        "SELECT MAX(worn_at) AS last_worn FROM outfit_history WHERE outfit_id = ?",
        [outfitId],
      );
      return row?.last_worn ?? null;
    },
    countWorn: async (outfitId: string) => {
      const row = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) AS count FROM outfit_history WHERE outfit_id = ?",
        [outfitId],
      );
      return Number(row?.count ?? 0);
    },
    remove: async (id: string) => {
      await db.runAsync("DELETE FROM outfit_history WHERE id = ?", [id]);
    },
    clear: async () => {
      await db.runAsync("DELETE FROM outfit_history");
    },
    count: async () => {
      const row = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) AS count FROM outfit_history",
      );
      return Number(row?.count ?? 0);
    },
  };
}
