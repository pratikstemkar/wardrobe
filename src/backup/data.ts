import { z } from "zod";

import type { SqliteValue } from "@/data/sql";

/**
 * `data.json` envelope. Rows stay as raw SQLite rows (JSON columns encoded) and
 * are validated table-by-table by the repositories on restore, so this only
 * checks the overall shape.
 */
export const backupRowSchema = z.record(z.string(), z.unknown());

export const backupDataSchema = z.object({
  items: z.array(backupRowSchema),
  outfits: z.array(backupRowSchema),
  outfitItems: z.array(backupRowSchema),
  history: z.array(backupRowSchema),
  feedback: z.array(backupRowSchema),
  weights: z.array(backupRowSchema),
  settings: z.array(backupRowSchema),
  // Added in schema v2; absent in backups taken before the shopping list.
  shopping: z.array(backupRowSchema).default([]),
});

export type BackupRowData = Record<string, SqliteValue>;

export interface BackupData {
  items: BackupRowData[];
  outfits: BackupRowData[];
  outfitItems: BackupRowData[];
  history: BackupRowData[];
  feedback: BackupRowData[];
  weights: BackupRowData[];
  settings: BackupRowData[];
  shopping: BackupRowData[];
}
