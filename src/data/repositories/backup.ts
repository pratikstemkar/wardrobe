import type { z } from "zod";

import {
  clothingItemRowSchema,
  learnedWeightRowSchema,
  outfitFeedbackRowSchema,
  outfitHistoryRowSchema,
  outfitItemRowSchema,
  outfitRowSchema,
  settingRowSchema,
  shoppingItemRowSchema,
} from "../row-schemas";
import type { SqliteValue } from "../sql";
import type { RepositoryContext } from "./types";

/** One raw SQLite row as stored in a backup (JSON columns stay encoded). */
export type BackupRow = Record<string, SqliteValue>;

export interface BackupDump {
  items: BackupRow[];
  outfits: BackupRow[];
  outfitItems: BackupRow[];
  history: BackupRow[];
  feedback: BackupRow[];
  weights: BackupRow[];
  settings: BackupRow[];
  shopping: BackupRow[];
}

export type BackupTable = keyof BackupDump;

export type RestoreMode = "merge" | "replace";

export interface RestoreReport {
  mode: RestoreMode;
  inserted: Record<BackupTable, number>;
  skipped: Record<BackupTable, number>;
}

export interface BackupRepository {
  /** Full relational dump of every table, as raw rows. */
  dump(): Promise<BackupDump>;
  /**
   * Restores a dump atomically. `merge` inserts only rows whose primary key is
   * absent; `replace` wipes the tables first. Every row is validated before it
   * is written, and a failure rolls the whole thing back.
   */
  restore(dump: BackupDump, mode: RestoreMode): Promise<RestoreReport>;
  /** Deletes every row from every table (used by delete-all and replace). */
  wipe(): Promise<void>;
}

interface TableSpec {
  table: string;
  columns: readonly string[];
  schema: z.ZodType;
}

/** Order matters: parents before children for inserts, reverse for deletes. */
const TABLE_ORDER: readonly BackupTable[] = [
  "items",
  "shopping",
  "outfits",
  "outfitItems",
  "history",
  "feedback",
  "weights",
  "settings",
];

const TABLES: Record<BackupTable, TableSpec> = {
  items: {
    table: "clothing_items",
    columns: [
      "id",
      "name",
      "category",
      "subcategory",
      "image_path",
      "thumbnail_path",
      "primary_color",
      "primary_color_hex",
      "secondary_colors",
      "pattern",
      "formality",
      "seasons",
      "occasions",
      "fit",
      "material",
      "status",
      "is_favorite",
      "created_at",
      "updated_at",
    ],
    schema: clothingItemRowSchema,
  },
  outfits: {
    table: "outfits",
    columns: ["id", "name", "source", "is_favorite", "explanation_json", "created_at", "updated_at"],
    schema: outfitRowSchema,
  },
  outfitItems: {
    table: "outfit_items",
    columns: ["outfit_id", "item_id", "role"],
    schema: outfitItemRowSchema,
  },
  history: {
    table: "outfit_history",
    columns: ["id", "outfit_id", "worn_date", "worn_at", "season", "occasion", "snapshot_json"],
    schema: outfitHistoryRowSchema,
  },
  feedback: {
    table: "outfit_feedback",
    columns: ["id", "outfit_id", "signal", "created_at"],
    schema: outfitFeedbackRowSchema,
  },
  weights: {
    table: "learned_weights",
    columns: ["key", "weight", "evidence_count", "updated_at"],
    schema: learnedWeightRowSchema,
  },
  settings: {
    table: "app_settings",
    columns: ["key", "value", "updated_at"],
    schema: settingRowSchema,
  },
  shopping: {
    table: "shopping_items",
    columns: [
      "id",
      "name",
      "category",
      "colors",
      "pattern",
      "formality",
      "seasons",
      "occasions",
      "priority",
      "price_estimate",
      "price_paid",
      "status",
      "source",
      "reason",
      "notes",
      "item_id",
      "bought_at",
      "created_at",
      "updated_at",
    ],
    schema: shoppingItemRowSchema,
  },
};

function emptyCounts(): Record<BackupTable, number> {
  return Object.fromEntries(TABLE_ORDER.map((table) => [table, 0])) as Record<
    BackupTable,
    number
  >;
}

export function createBackupRepository(context: RepositoryContext): BackupRepository {
  const { db } = context;

  async function dumpTable(table: BackupTable): Promise<BackupRow[]> {
    const spec = TABLES[table];
    const rows = await db.getAllAsync<BackupRow>(
      `SELECT ${spec.columns.join(", ")} FROM ${spec.table}`,
    );
    // Validate at the boundary so a corrupt DB surfaces here, not mid-restore.
    return rows.map((row) => {
      spec.schema.parse(row);
      return row;
    });
  }

  async function insertRows(
    table: BackupTable,
    rows: readonly BackupRow[],
    mode: RestoreMode,
  ): Promise<{ inserted: number; skipped: number }> {
    const spec = TABLES[table];
    const placeholders = spec.columns.map(() => "?").join(", ");
    const verb = mode === "merge" ? "INSERT OR IGNORE" : "INSERT";
    let inserted = 0;
    let skipped = 0;

    for (const row of rows) {
      spec.schema.parse(row);
      const params = spec.columns.map((column) => row[column] ?? null);
      const result = await db.runAsync(
        `${verb} INTO ${spec.table} (${spec.columns.join(", ")}) VALUES (${placeholders})`,
        params,
      );
      if (result.changes > 0) inserted += 1;
      else skipped += 1;
    }

    return { inserted, skipped };
  }

  return {
    dump: async () => {
      const entries = await Promise.all(
        TABLE_ORDER.map(async (table) => [table, await dumpTable(table)] as const),
      );
      return Object.fromEntries(entries) as unknown as BackupDump;
    },
    restore: async (dump, mode) => {
      const inserted = emptyCounts();
      const skipped = emptyCounts();

      await db.withTransactionAsync(async () => {
        if (mode === "replace") {
          for (const table of [...TABLE_ORDER].reverse()) {
            await db.runAsync(`DELETE FROM ${TABLES[table].table}`);
          }
        }
        for (const table of TABLE_ORDER) {
          const result = await insertRows(table, dump[table] ?? [], mode);
          inserted[table] = result.inserted;
          skipped[table] = result.skipped;
        }
      });

      return { mode, inserted, skipped };
    },
    wipe: async () => {
      await db.withTransactionAsync(async () => {
        for (const table of [...TABLE_ORDER].reverse()) {
          await db.runAsync(`DELETE FROM ${TABLES[table].table}`);
        }
      });
    },
  };
}
