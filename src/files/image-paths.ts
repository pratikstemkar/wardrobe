/**
 * Image path rules (ARCHITECTURE §6 / ADR-006).
 *
 * Paths stored in SQLite are **relative** to the app-private document
 * directory, so they survive iOS container changes across updates.
 *
 * This module is pure TypeScript: no Expo/React Native imports, so the path
 * rules (including the path-traversal guards used by import) are unit tested.
 */

export const IMAGES_DIR = "images/items";
export const FULL_IMAGE_SUFFIX = ".jpg";
export const THUMBNAIL_SUFFIX = ".thumb.jpg";

/** Ids are our own, but validate anyway: they become file names. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

const MANAGED_IMAGE = new RegExp(
  `^${IMAGES_DIR}/[A-Za-z0-9_-]{1,64}(\\.thumb)?\\.jpg$`,
);

export function assertSafeImageId(id: string): void {
  if (!SAFE_ID.test(id)) {
    throw new Error(`Unsafe image id: ${JSON.stringify(id)}`);
  }
}

export function imageFileName(id: string): string {
  assertSafeImageId(id);
  return `${id}${FULL_IMAGE_SUFFIX}`;
}

export function thumbnailFileName(id: string): string {
  assertSafeImageId(id);
  return `${id}${THUMBNAIL_SUFFIX}`;
}

export function imageRelativePath(id: string): string {
  return `${IMAGES_DIR}/${imageFileName(id)}`;
}

export function thumbnailRelativePath(id: string): string {
  return `${IMAGES_DIR}/${thumbnailFileName(id)}`;
}

/**
 * True only for files this app created. The orphan sweep uses this so it can
 * never delete anything it does not own.
 */
export function isManagedImagePath(path: string): boolean {
  return MANAGED_IMAGE.test(path);
}

/** Rejects absolute paths, `..` traversal, backslashes and foreign files. */
export function assertSafeRelativePath(path: string): void {
  if (!path || path.startsWith("/") || path.includes("..") || path.includes("\\")) {
    throw new Error(`Unsafe relative path: ${JSON.stringify(path)}`);
  }
  if (!isManagedImagePath(path)) {
    throw new Error(`Not a managed image path: ${JSON.stringify(path)}`);
  }
}
