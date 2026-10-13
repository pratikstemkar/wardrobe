import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type ArchiveFiles = Record<string, Uint8Array>;

/** Hard caps so a hostile or oversized archive cannot exhaust memory. */
export const BACKUP_LIMITS = {
  manifestBytes: 1 * 1024 * 1024,
  dataBytes: 50 * 1024 * 1024,
  maxImages: 5000,
  maxImageBytes: 20 * 1024 * 1024,
} as const;

export function zipArchive(files: ArchiveFiles): Uint8Array {
  return zipSync(files, { level: 6 });
}

export function unzipArchive(bytes: Uint8Array): ArchiveFiles {
  return unzipSync(bytes);
}

export function encodeUtf8(text: string): Uint8Array {
  return strToU8(text);
}

export function decodeUtf8(bytes: Uint8Array): string {
  return strFromU8(bytes);
}
