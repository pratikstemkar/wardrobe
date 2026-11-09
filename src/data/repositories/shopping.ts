import {
  newShoppingItemSchema,
  shoppingItemPatchSchema,
  type NewShoppingItemInput,
  type ShoppingFilter,
  type ShoppingItem,
  type ShoppingItemPatch,
} from "@/core/types/shopping";

import { rowToShoppingItem } from "../mappers";
import type { SqliteValue } from "../sql";
import type { RepositoryContext } from "./types";

const COLUMNS = `id, name, category, colors, pattern, formality, seasons, occasions,
  priority, price_estimate, price_paid, status, source, reason, notes, item_id,
  bought_at, created_at, updated_at`;

export interface MarkBoughtOptions {
  /** What was actually paid (falls back to the estimate in the UI). */
  pricePaid?: number | null;
  /** Wardrobe item it became, when converted. */
  itemId?: string | null;
  /** ISO timestamp of the purchase. */
  boughtAt: string;
}

export interface ShoppingRepository {
  /** `options.id` lets a caller pin the id (tests, import). */
  create(input: NewShoppingItemInput, options?: { id?: string }): Promise<ShoppingItem>;
  getById(id: string): Promise<ShoppingItem | null>;
  list(filter?: ShoppingFilter): Promise<ShoppingItem[]>;
  update(id: string, patch: ShoppingItemPatch): Promise<ShoppingItem>;
  /** Records a purchase and links the wardrobe item it became. */
  markBought(id: string, options: MarkBoughtOptions): Promise<ShoppingItem>;
  remove(id: string): Promise<void>;
}

export function createShoppingRepository(context: RepositoryContext): ShoppingRepository {
  const { db, newId, now } = context;

  async function getById(id: string): Promise<ShoppingItem | null> {
    const row = await db.getFirstAsync(`SELECT ${COLUMNS} FROM shopping_items WHERE id = ?`, [id]);
    return row ? rowToShoppingItem(row) : null;
  }

  async function readBack(id: string): Promise<ShoppingItem> {
    const item = await getById(id);
    if (!item) throw new Error(`Shopping item could not be read back: ${id}`);
    return item;
  }

  return {
    create: async (input, options) => {
      const item = newShoppingItemSchema.parse(input);
      const id = options?.id ?? newId();
      const timestamp = now();

      await db.runAsync(
        `INSERT INTO shopping_items (
          id, name, category, colors, pattern, formality, seasons, occasions,
          priority, price_estimate, price_paid, status, source, reason, notes,
          item_id, bought_at, created_at, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          item.name,
          item.category,
          JSON.stringify(item.colors),
          item.pattern ?? null,
          item.formality ?? null,
          JSON.stringify(item.seasons),
          JSON.stringify(item.occasions),
          item.priority,
          item.priceEstimate ?? null,
          item.pricePaid ?? null,
          item.status,
          item.source,
          item.reason ?? null,
          item.notes ?? null,
          item.itemId ?? null,
          null,
          timestamp,
          timestamp,
        ],
      );

      return readBack(id);
    },

    getById,

    list: async (filter) => {
      const clauses: string[] = [];
      const params: SqliteValue[] = [];
      if (filter?.status) {
        clauses.push("status = ?");
        params.push(filter.status);
      }
      if (filter?.category) {
        clauses.push("category = ?");
        params.push(filter.category);
      }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
      const rows = await db.getAllAsync(
        `SELECT ${COLUMNS} FROM shopping_items${where} ORDER BY created_at DESC, id DESC`,
        params,
      );
      return rows.map(rowToShoppingItem);
    },

    update: async (id, patch) => {
      const parsed = shoppingItemPatchSchema.parse(patch);
      const existing = await getById(id);
      if (!existing) throw new Error(`Shopping item not found: ${id}`);

      const defined = Object.fromEntries(
        Object.entries(parsed).filter(([, value]) => value !== undefined),
      );
      const next: ShoppingItem = {
        ...existing,
        ...(defined as Partial<ShoppingItem>),
        id: existing.id,
        createdAt: existing.createdAt,
      };

      await db.runAsync(
        `UPDATE shopping_items SET
          name = ?, category = ?, colors = ?, pattern = ?, formality = ?,
          seasons = ?, occasions = ?, priority = ?, price_estimate = ?,
          price_paid = ?, status = ?, source = ?, reason = ?, notes = ?,
          item_id = ?, updated_at = ?
        WHERE id = ?`,
        [
          next.name,
          next.category,
          JSON.stringify(next.colors),
          next.pattern,
          next.formality,
          JSON.stringify(next.seasons),
          JSON.stringify(next.occasions),
          next.priority,
          next.priceEstimate,
          next.pricePaid,
          next.status,
          next.source,
          next.reason,
          next.notes,
          next.itemId,
          now(),
          id,
        ],
      );

      return readBack(id);
    },

    markBought: async (id, options) => {
      await db.runAsync(
        `UPDATE shopping_items SET
          status = 'bought', price_paid = ?, item_id = ?, bought_at = ?, updated_at = ?
        WHERE id = ?`,
        [options.pricePaid ?? null, options.itemId ?? null, options.boughtAt, now(), id],
      );
      return readBack(id);
    },

    remove: async (id) => {
      await db.runAsync("DELETE FROM shopping_items WHERE id = ?", [id]);
    },
  };
}
