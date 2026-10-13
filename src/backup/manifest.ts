import { z } from "zod";

/** Identifies our archives and gates versioned migrators on import. */
export const BACKUP_FORMAT = "wardrobe-backup";
export const BACKUP_FORMAT_VERSION = 1;

export const backupImageEntrySchema = z.object({
  /** Archive path, e.g. `images/<uuid>.jpg`. */
  path: z.string(),
  sha256: z.string(),
});

export const backupManifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.number().int().min(1),
  schemaVersion: z.number().int().min(1),
  appVersion: z.string(),
  createdAt: z.string(),
  counts: z.object({
    items: z.number().int().min(0),
    outfits: z.number().int().min(0),
    history: z.number().int().min(0),
  }),
  images: z.array(backupImageEntrySchema),
});

export type BackupManifest = z.infer<typeof backupManifestSchema>;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** `wardrobe-backup-YYYYMMDD-HHmm.zip` (DATA_MODEL §6). */
export function backupFileName(date: Date = new Date()): string {
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `wardrobe-backup-${stamp}.zip`;
}
