import type { OutfitSource } from "@/core/types/enums";
import {
  newOutfitSchema,
  type NewOutfitInput,
  type OutfitExplanation,
  type OutfitItemRef,
  type OutfitWithItems,
} from "@/core/types/outfit";

import { rowToOutfit, rowToOutfitItemRef } from "../mappers";
import type { SqliteExecutor, SqliteValue } from "../sql";
import type { RepositoryContext } from "./types";

const OUTFIT_COLUMNS = `id, name, source, is_favorite, explanation_json, created_at, updated_at`;

export interface OutfitFilter {
  source?: OutfitSource;
  favoriteOnly?: boolean;
  limit?: number;
}

export interface OutfitsRepository {
  create(input: NewOutfitInput): Promise<OutfitWithItems>;
  getById(id: string): Promise<OutfitWithItems | null>;
  list(filter?: OutfitFilter): Promise<OutfitWithItems[]>;
  /** Renames an outfit; `null` clears the name (falls back to a default label). */
  rename(id: string, name: string | null): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  setExplanation(id: string, explanation: OutfitExplanation | null): Promise<void>;
  /** Replaces the outfit's garments (used by swap / builder edit). */
  replaceItems(id: string, items: OutfitItemRef[]): Promise<void>;
  /** How many saved outfits include this item (delete-impact warning). */
  countUsingItem(itemId: string): Promise<number>;
  /** Names of every named outfit (used to auto-number default names). */
  listNames(): Promise<string[]>;
  /** Total saved outfits, optionally only favourites (profile stats). */
  count(filter?: { favoriteOnly?: boolean }): Promise<number>;
  /** Finds an outfit whose garment set matches exactly (used to de-duplicate). */
  findByItemIds(
    itemIds: readonly string[],
    source?: OutfitSource,
  ): Promise<OutfitWithItems | null>;
  remove(id: string): Promise<void>;
}

async function loadItemsByOutfit(
  db: SqliteExecutor,
  outfitIds: readonly string[],
): Promise<Map<string, OutfitItemRef[]>> {
  const map = new Map<string, OutfitItemRef[]>();
  if (outfitIds.length === 0) return map;

  const placeholders = outfitIds.map(() => "?").join(", ");
  const rows = await db.getAllAsync<{ outfit_id: string }>(
    `SELECT outfit_id, item_id, role FROM outfit_items WHERE outfit_id IN (${placeholders})`,
    [...outfitIds],
  );

  for (const row of rows) {
    const ref = rowToOutfitItemRef(row);
    const bucket = map.get(row.outfit_id) ?? [];
    bucket.push(ref);
    map.set(row.outfit_id, bucket);
  }
  return map;
}

export function createOutfitsRepository(context: RepositoryContext): OutfitsRepository {
  const { db, newId, now } = context;

  async function getById(id: string): Promise<OutfitWithItems | null> {
    const row = await db.getFirstAsync(`SELECT ${OUTFIT_COLUMNS} FROM outfits WHERE id = ?`, [id]);
    if (!row) return null;
    const itemsByOutfit = await loadItemsByOutfit(db, [id]);
    return { ...rowToOutfit(row, []), items: itemsByOutfit.get(id) ?? [] };
  }

  async function create(input: NewOutfitInput): Promise<OutfitWithItems> {
    const outfit = newOutfitSchema.parse(input);
    const id = newId();
    const timestamp = now();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO outfits (id, name, source, is_favorite, explanation_json, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?)`,
        [
          id,
          outfit.name ?? null,
          outfit.source,
          outfit.isFavorite ? 1 : 0,
          outfit.explanation ? JSON.stringify(outfit.explanation) : null,
          timestamp,
          timestamp,
        ],
      );

      for (const item of outfit.items) {
        await db.runAsync(
          "INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)",
          [id, item.itemId, item.role],
        );
      }
    });

    const created = await getById(id);
    if (!created) {
      throw new Error("Outfit could not be read back after insert.");
    }
    return created;
  }

  async function list(filter?: OutfitFilter): Promise<OutfitWithItems[]> {
    const clauses: string[] = [];
    const params: SqliteValue[] = [];

    if (filter?.source) {
      clauses.push("source = ?");
      params.push(filter.source);
    }
    if (filter?.favoriteOnly) {
      clauses.push("is_favorite = 1");
    }

    const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
    const limit = filter?.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : "";

    const rows = await db.getAllAsync(
      `SELECT ${OUTFIT_COLUMNS} FROM outfits${where} ORDER BY created_at DESC, id DESC${limit}`,
      params,
    );

    const ids = rows.map((row) => (row as { id: string }).id);
    const itemsByOutfit = await loadItemsByOutfit(db, ids);

    return rows.map((row) => ({
      ...rowToOutfit(row, []),
      items: itemsByOutfit.get((row as { id: string }).id) ?? [],
    }));
  }

  return {
    create,
    getById,
    list,
    rename: async (id, name) => {
      await db.runAsync("UPDATE outfits SET name = ?, updated_at = ? WHERE id = ?", [
        name,
        now(),
        id,
      ]);
    },
    setFavorite: async (id, favorite) => {
      await db.runAsync("UPDATE outfits SET is_favorite = ?, updated_at = ? WHERE id = ?", [
        favorite ? 1 : 0,
        now(),
        id,
      ]);
    },
    setExplanation: async (id, explanation) => {
      await db.runAsync("UPDATE outfits SET explanation_json = ?, updated_at = ? WHERE id = ?", [
        explanation ? JSON.stringify(explanation) : null,
        now(),
        id,
      ]);
    },
    replaceItems: async (id, items) => {
      await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM outfit_items WHERE outfit_id = ?", [id]);
        for (const item of items) {
          await db.runAsync(
            "INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)",
            [id, item.itemId, item.role],
          );
        }
        await db.runAsync("UPDATE outfits SET updated_at = ? WHERE id = ?", [now(), id]);
      });
    },
    countUsingItem: async (itemId: string) => {
      const row = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(DISTINCT outfit_id) AS count FROM outfit_items WHERE item_id = ?",
        [itemId],
      );
      return Number(row?.count ?? 0);
    },
    listNames: async () => {
      const rows = await db.getAllAsync<{ name: string | null }>(
        "SELECT name FROM outfits WHERE name IS NOT NULL AND trim(name) <> ''",
      );
      return rows
        .map((row) => row.name)
        .filter((name): name is string => name !== null);
    },
    count: async (filter) => {
      const where = filter?.favoriteOnly ? " WHERE is_favorite = 1" : "";
      const row = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM outfits${where}`,
      );
      return Number(row?.count ?? 0);
    },
    findByItemIds: async (itemIds, source) => {
      const unique = [...new Set(itemIds)];
      if (unique.length === 0) return null;

      const placeholders = unique.map(() => "?").join(", ");
      // Placeholder order: [source?] then the two HAVING counts around the IN list.
      const params: SqliteValue[] = source ? [source] : [];
      params.push(unique.length, ...unique, unique.length);

      const row = await db.getFirstAsync<{ id: string }>(
        `SELECT o.id AS id
           FROM outfits o
           JOIN outfit_items oi ON oi.outfit_id = o.id
          WHERE 1 = 1 ${source ? "AND o.source = ?" : ""}
          GROUP BY o.id
         HAVING COUNT(DISTINCT oi.item_id) = ?
            AND COUNT(DISTINCT CASE WHEN oi.item_id IN (${placeholders}) THEN oi.item_id END) = ?
          LIMIT 1`,
        params,
      );

      return row ? getById(row.id) : null;
    },
    remove: async (id) => {
      // Cascades to outfit_items, outfit_history and outfit_feedback.
      await db.runAsync("DELETE FROM outfits WHERE id = ?", [id]);
    },
  };
}
