import type { BackupDump } from "@/data/repositories/backup";

import {
  BACKUP_LIMITS,
  decodeUtf8,
  unzipArchive,
  type ArchiveFiles,
} from "./archive";
import { backupDataSchema, type BackupData } from "./data";
import { backupManifestSchema, type BackupManifest } from "./manifest";
import { migrateDump } from "./migrators";
import { isArchiveImagePath, toStoredPath } from "./paths";

export interface ParsedBackup {
  manifest: BackupManifest;
  dump: BackupDump;
  /** Stored relative path (`images/items/<name>`) → verified bytes. */
  images: Record<string, Uint8Array>;
}

/**
 * Validates an archive end to end: format, sizes, path safety, checksums and row
 * shape (DATA_MODEL §6, import steps 2–6). Throws a human-readable error on any
 * rejection so the UI can surface it directly.
 */
export async function parseBackup(
  bytes: Uint8Array,
  hash: (bytes: Uint8Array) => Promise<string>,
): Promise<ParsedBackup> {
  let files: ArchiveFiles;
  try {
    files = unzipArchive(bytes);
  } catch {
    throw new Error("This file is not a valid backup archive.");
  }

  const manifestRaw = files["manifest.json"];
  if (!manifestRaw) throw new Error("Backup is missing its manifest.");
  if (manifestRaw.length > BACKUP_LIMITS.manifestBytes) {
    throw new Error("Backup manifest is too large.");
  }

  const manifest = backupManifestSchema.parse(parseJson(manifestRaw, "manifest"));

  const dataRaw = files["data.json"];
  if (!dataRaw) throw new Error("Backup is missing its data.");
  if (dataRaw.length > BACKUP_LIMITS.dataBytes) {
    throw new Error("Backup data is too large.");
  }

  const dump = migrateDump(
    backupDataSchema.parse(parseJson(dataRaw, "data")) as BackupData,
    manifest.formatVersion,
  );

  if (manifest.images.length > BACKUP_LIMITS.maxImages) {
    throw new Error("Backup contains too many images.");
  }

  const images: Record<string, Uint8Array> = {};
  for (const entry of manifest.images) {
    if (!isArchiveImagePath(entry.path)) {
      throw new Error(`Backup contains an unsafe image path: ${entry.path}`);
    }
    const data = files[entry.path];
    if (!data) throw new Error(`Backup is missing image: ${entry.path}`);
    if (data.length > BACKUP_LIMITS.maxImageBytes) {
      throw new Error(`Backup image is too large: ${entry.path}`);
    }
    const digest = await hash(data);
    if (digest !== entry.sha256) {
      throw new Error(`Backup image failed its integrity check: ${entry.path}`);
    }
    images[toStoredPath(entry.path)] = data;
  }

  return { manifest, dump, images };
}

function parseJson(bytes: Uint8Array, label: string): unknown {
  try {
    return JSON.parse(decodeUtf8(bytes));
  } catch {
    throw new Error(`Backup ${label} is not valid JSON.`);
  }
}
