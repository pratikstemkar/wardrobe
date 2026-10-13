import { Directory, File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";

/**
 * Platform-facing helpers for backup/restore. Everything Expo-specific lives
 * here so `src/backup/*` stays pure and unit-testable.
 */

/** Reads a file stored relative to the app-private document directory. */
export async function readStoredBytes(relativePath: string): Promise<Uint8Array> {
  return new File(Paths.document, relativePath).bytes();
}

/** Writes bytes to a path relative to the document directory. */
export function writeStoredBytes(relativePath: string, bytes: Uint8Array): void {
  const file = new File(Paths.document, relativePath);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
}

/** Writes a scratch file to the cache directory and returns its URI. */
export function writeCacheFile(name: string, bytes: Uint8Array): string {
  const directory = new Directory(Paths.cache, "backups");
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const file = new File(directory, name);
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

export async function shareFile(uri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(uri, {
    mimeType: "application/zip",
    UTI: "com.pkware.zip-archive",
    dialogTitle: "Save your wardrobe backup",
  });
}

/** Opens the system picker and returns the chosen file's bytes, or null. */
export async function pickBackupBytes(): Promise<Uint8Array | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/zip", "application/octet-stream", "*/*"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return new File(result.assets[0].uri).bytes();
}

/** SHA-256 (lower-case hex) of the given bytes. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // `expo-crypto` types want `BufferSource` backed by a plain `ArrayBuffer`;
  // our byte arrays are always concrete, so the cast is safe.
  const digest = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    bytes as unknown as BufferSource,
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
