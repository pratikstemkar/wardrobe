import { colorHex } from "@/core/color/palette";
import {
  clothingItemPatchSchema,
  newClothingItemSchema,
  type ClothingItem,
  type ClothingItemPatch,
  type ItemFilter,
  type NewClothingItemInput,
} from "@/core/types/clothing";
import { ITEM_STATUSES, type ItemStatus } from "@/core/types/enums";

import { rowToClothingItem } from "../mappers";
import type { SqliteValue } from "../sql";
import type { RepositoryContext } from "./types";

const ITEM_COLUMNS = `id, name, category, subcategory, image_path, thumbnail_path,
  primary_color, primary_color_hex, secondary_colors, pattern, formality, seasons,
  occasions, fit, material, status, is_favorite, created_at, updated_at`;

export interface ItemsRepository {
  /** `options.id` lets the caller choose the id (e.g. to match the image file name). */
  create(input: NewClothingItemInput, options?: { id?: string }): Promise<ClothingItem>;
  getById(id: string): Promise<ClothingItem | null>;
  list(filter?: ItemFilter): Promise<ClothingItem[]>;
  update(id: string, patch: ClothingItemPatch): Promise<ClothingItem>;
  setStatus(id: string, status: ItemStatus): Promise<ClothingItem>;
  setFavorite(id: string, favorite: boolean): Promise<ClothingItem>;
  remove(id: string): Promise<void>;
  countByStatus(): Promise<Record<ItemStatus, number>>;
  /** Every image + thumbnail path currently referenced (for the orphan sweep). */
  listReferencedImagePaths(): Promise<string[]>;
}

export function createItemsRepository(context: RepositoryContext): ItemsRepository {
  const { db, newId, now } = context;

  async function getById(id: string): Promise<ClothingItem | null> {
    const row = await db.getFirstAsync(
      `SELECT ${ITEM_COLUMNS} FROM clothing_items WHERE id = ?`,
      [id],
    );
    return row ? rowToClothingItem(row) : null;
  }

  async function create(
    input: NewClothingItemInput,
    options?: { id?: string },
  ): Promise<ClothingItem> {
    const item = newClothingItemSchema.parse(input);
    const id = options?.id ?? newId();
    const timestamp = now();

    await db.runAsync(
      `INSERT INTO clothing_items (
        id, name, category, subcategory, image_path, thumbnail_path,
        primary_color, primary_color_hex, secondary_colors, pattern, formality,
        seasons, occasions, fit, material, status, is_favorite, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        item.name,
        item.category,
        item.subcategory ?? null,
        item.imagePath,
        item.thumbnailPath ?? null,
        item.primaryColor,
        colorHex(item.primaryColor),
        JSON.stringify(item.secondaryColors),
        item.pattern,
        item.formality,
        JSON.stringify(item.seasons),
        JSON.stringify(item.occasions),
        item.fit ?? null,
        item.material ?? null,
        item.status,
        item.isFavorite ? 1 : 0,
        timestamp,
        timestamp,
      ],
    );

    const created = await getById(id);
    if (!created) {
      throw new Error("Clothing item could not be read back after insert.");
    }
    return created;
  }

  async function list(filter?: ItemFilter): Promise<ClothingItem[]> {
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
    if (filter?.color) {
      clauses.push("primary_color = ?");
      params.push(filter.color);
    }
    if (filter?.search) {
      clauses.push("name LIKE ?");
      params.push(`%${filter.search}%`);
    }

    const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
    const rows = await db.getAllAsync(
      `SELECT ${ITEM_COLUMNS} FROM clothing_items${where} ORDER BY created_at DESC, id DESC`,
      params,
    );

    let items = rows.map(rowToClothingItem);

    // JSON-array filters are applied in JS: wardrobes are small and this avoids
    // depending on the JSON1 extension being compiled into every SQLite build.
    const seasonFilter = filter?.season;
    if (seasonFilter) {
      items = items.filter((item) => item.seasons.includes("all") || item.seasons.includes(seasonFilter));
    }
    const occasionFilter = filter?.occasion;
    if (occasionFilter) {
      items = items.filter(
        (item) => item.occasions.length === 0 || item.occasions.includes(occasionFilter),
      );
    }

    return items;
  }

  async function writeFull(item: ClothingItem, timestamp: string): Promise<void> {
    await db.runAsync(
      `UPDATE clothing_items SET
        name = ?, category = ?, subcategory = ?, image_path = ?, thumbnail_path = ?,
        primary_color = ?, primary_color_hex = ?, secondary_colors = ?, pattern = ?,
        formality = ?, seasons = ?, occasions = ?, fit = ?, material = ?, status = ?,
        is_favorite = ?, updated_at = ?
      WHERE id = ?`,
      [
        item.name,
        item.category,
        item.subcategory,
        item.imagePath,
        item.thumbnailPath,
        item.primaryColor,
        colorHex(item.primaryColor),
        JSON.stringify(item.secondaryColors),
        item.pattern,
        item.formality,
        JSON.stringify(item.seasons),
        JSON.stringify(item.occasions),
        item.fit,
        item.material,
        item.status,
        item.isFavorite ? 1 : 0,
        timestamp,
        item.id,
      ],
    );
  }

  async function update(id: string, patch: ClothingItemPatch): Promise<ClothingItem> {
    const parsed = clothingItemPatchSchema.parse(patch);
    const existing = await getById(id);
    if (!existing) {
      throw new Error(`Clothing item not found: ${id}`);
    }

    const defined = Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => value !== undefined),
    );

    const next: ClothingItem = {
      ...existing,
      ...(defined as Partial<ClothingItem>),
      id: existing.id,
      createdAt: existing.createdAt,
    };

    await writeFull(next, now());
    const updated = await getById(id);
    if (!updated) {
      throw new Error(`Clothing item not found after update: ${id}`);
    }
    return updated;
  }

  return {
    create,
    getById,
    list,
    update,
    setStatus: (id, status) => update(id, { status }),
    setFavorite: (id, isFavorite) => update(id, { isFavorite }),
    remove: async (id) => {
      // `outfit_items` rows cascade; outfits become partial rather than dangling.
      await db.runAsync("DELETE FROM clothing_items WHERE id = ?", [id]);
    },
    countByStatus: async () => {
      const rows = await db.getAllAsync<{ status: ItemStatus; count: number }>(
        "SELECT status, COUNT(*) AS count FROM clothing_items GROUP BY status",
      );
      const counts = Object.fromEntries(ITEM_STATUSES.map((status) => [status, 0])) as Record<
        ItemStatus,
        number
      >;
      for (const row of rows) {
        counts[row.status] = Number(row.count);
      }
      return counts;
    },
    listReferencedImagePaths: async () => {
      const rows = await db.getAllAsync<{ image_path: string; thumbnail_path: string | null }>(
        "SELECT image_path, thumbnail_path FROM clothing_items",
      );
      const paths: string[] = [];
      for (const row of rows) {
        if (row.image_path) paths.push(row.image_path);
        if (row.thumbnail_path) paths.push(row.thumbnail_path);
      }
      return paths;
    },
  };
}
