import { IMAGES_DIR } from "@/files/image-paths";

/**
 * Archive path rules (DATA_MODEL §6). Stored images live under
 * `images/items/<name>` but the archive flattens them to `images/<name>`, so the
 * import guard only has to reason about one directory level.
 */

const ARCHIVE_IMAGE = /^images\/[A-Za-z0-9_-]{1,64}(\.thumb)?\.(jpg|png)$/;

export function isArchiveImagePath(path: string): boolean {
  return ARCHIVE_IMAGE.test(path);
}

/** `images/items/<name>` → `images/<name>`. */
export function toArchivePath(storedPath: string): string {
  const name = storedPath.slice(storedPath.lastIndexOf("/") + 1);
  return `images/${name}`;
}

/** `images/<name>` → `images/items/<name>`; rejects traversal and foreign files. */
export function toStoredPath(archivePath: string): string {
  if (!isArchiveImagePath(archivePath)) {
    throw new Error(`Unsafe backup image path: ${JSON.stringify(archivePath)}`);
  }
  return `${IMAGES_DIR}/${archivePath.slice("images/".length)}`;
}
