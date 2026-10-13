import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import {
  createBackup,
  parseBackup,
  type BackupDump,
  type RestoreMode,
  type RestoreReport,
} from "@/backup";
import { pickBackupBytes, readStoredBytes, sha256Hex, shareFile, writeCacheFile, writeStoredBytes } from "@/backup/expo-files";
import { SETTINGS_KEYS } from "@/core/types/settings";
import type { Repositories } from "@/data/repositories";
import { useRepositories } from "@/data/provider";
import { MIGRATIONS } from "@/data/migrations";
import { imageStore } from "@/files/expo-image-store";
import { appVersionLabel } from "@/lib/app-version";

const backupMetaSchema = z.object({ lastExportAt: z.string().nullable() });

function currentSchemaVersion(): number {
  return MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 1;
}

function idFromPath(storedPath: string): string {
  return storedPath.slice(storedPath.lastIndexOf("/") + 1).replace(/\.(jpg|png)$/, "");
}

async function buildAndShareBackup(repositories: Repositories) {
  const dump = await repositories.backup.dump();
  const paths = await repositories.items.listReferencedImagePaths();

  // Full images only — thumbnails are regenerated on restore.
  const images: Record<string, Uint8Array> = {};
  for (const path of paths) {
    if (path.includes(".thumb.")) continue;
    images[path] = await readStoredBytes(path);
  }

  const createdAt = new Date().toISOString();
  const created = await createBackup({
    dump,
    schemaVersion: currentSchemaVersion(),
    appVersion: appVersionLabel(),
    createdAt,
    images,
    hash: sha256Hex,
  });

  await shareFile(writeCacheFile(created.fileName, created.bytes));
  await repositories.settings.set(SETTINGS_KEYS.backupMeta, { lastExportAt: createdAt });

  return { fileName: created.fileName, manifest: created.manifest };
}

/** Timestamp of the most recent export, for the settings copy. */
export function useBackupMeta() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: ["backup", "meta"],
    queryFn: async () =>
      (await repositories.settings.get(SETTINGS_KEYS.backupMeta, backupMetaSchema)) ?? {
        lastExportAt: null,
      },
  });
}

/** Builds a backup archive and opens the share sheet. */
export function useBackupExport() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => buildAndShareBackup(repositories),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["backup", "meta"] }),
  });
}

export interface RestoreResult extends RestoreReport {
  itemCount: number;
}

/**
 * Picks a backup file and restores it. `replace` wipes first (after taking a
 * safety export); `merge` keeps existing rows and only fills gaps.
 */
export function useRestoreBackup() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mode: RestoreMode): Promise<RestoreResult | null> => {
      const bytes = await pickBackupBytes();
      if (!bytes) return null;

      const parsed = await parseBackup(bytes, sha256Hex);

      if (mode === "replace") {
        // Never wipe without a safety net — best effort so a share failure can't
        // strand the user.
        try {
          await buildAndShareBackup(repositories);
        } catch (error) {
          console.warn("[backup] safety export failed", error);
        }
      }

      const existingIds =
        mode === "merge"
          ? new Set((await repositories.items.list()).map((item) => item.id))
          : new Set<string>();

      const written: string[] = [];
      try {
        for (const [storedPath, imageBytes] of Object.entries(parsed.images)) {
          if (mode === "merge" && existingIds.has(idFromPath(storedPath))) continue;
          writeStoredBytes(storedPath, imageBytes);
          written.push(storedPath);
        }

        const report = await repositories.backup.restore(parsed.dump, mode);
        await backfillThumbnails(repositories, parsed.dump.items, existingIds, mode);
        await queryClient.invalidateQueries();
        await queryClient.invalidateQueries({ queryKey: ["backup", "meta"] });

        return { ...report, itemCount: parsed.dump.items.length };
      } catch (error) {
        await imageStore.removeImages(written);
        throw error;
      }
    },
  });
}

async function backfillThumbnails(
  repositories: Repositories,
  rows: BackupDump["items"],
  existingIds: Set<string>,
  mode: RestoreMode,
): Promise<void> {
  for (const row of rows) {
    const id = typeof row.id === "string" ? row.id : "";
    const imagePath = typeof row.image_path === "string" ? row.image_path : "";
    if (!id || !imagePath) continue;
    if (mode === "merge" && existingIds.has(id)) continue;

    const format = imagePath.endsWith(".png") ? "png" : "jpg";
    try {
      const thumbnailPath = await imageStore.regenerateThumbnail(imagePath, format);
      if (row.thumbnail_path !== thumbnailPath) {
        await repositories.items.update(id, { thumbnailPath });
      }
    } catch {
      // Non-fatal: the grid falls back to the full image or a placeholder.
    }
  }
}
