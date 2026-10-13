import type { BackupDump } from "@/data/repositories/backup";

import { BACKUP_LIMITS, encodeUtf8, zipArchive, type ArchiveFiles } from "./archive";
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  backupFileName,
  backupManifestSchema,
  type BackupManifest,
} from "./manifest";
import { toArchivePath } from "./paths";

export interface CreateBackupInput {
  dump: BackupDump;
  /** Current app schema version, recorded for forward compatibility. */
  schemaVersion: number;
  appVersion: string;
  /** ISO timestamp; also names the file. */
  createdAt: string;
  /** Stored relative path (`images/items/<name>`) → file bytes. */
  images: Record<string, Uint8Array>;
  /** SHA-256 (hex) of the given bytes. */
  hash: (bytes: Uint8Array) => Promise<string>;
}

export interface CreatedBackup {
  fileName: string;
  bytes: Uint8Array;
  manifest: BackupManifest;
}

/**
 * Builds a backup archive: `manifest.json` + `data.json` + the referenced
 * images (DATA_MODEL §6). Pure and synchronous apart from the injected hasher.
 */
export async function createBackup(input: CreateBackupInput): Promise<CreatedBackup> {
  const files: ArchiveFiles = {};
  const manifestImages: BackupManifest["images"] = [];

  for (const [storedPath, bytes] of Object.entries(input.images)) {
    if (bytes.length > BACKUP_LIMITS.maxImageBytes) {
      throw new Error(`Image is too large to back up: ${storedPath}`);
    }
    const archivePath = toArchivePath(storedPath);
    files[archivePath] = bytes;
    manifestImages.push({ path: archivePath, sha256: await input.hash(bytes) });
  }

  const manifest = backupManifestSchema.parse({
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: input.schemaVersion,
    appVersion: input.appVersion,
    createdAt: input.createdAt,
    counts: {
      items: input.dump.items.length,
      outfits: input.dump.outfits.length,
      history: input.dump.history.length,
    },
    images: manifestImages,
  });

  files["manifest.json"] = encodeUtf8(JSON.stringify(manifest, null, 2));
  files["data.json"] = encodeUtf8(JSON.stringify(input.dump));

  return {
    fileName: backupFileName(new Date(input.createdAt)),
    bytes: zipArchive(files),
    manifest,
  };
}
