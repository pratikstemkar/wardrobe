import {
  IMAGES_DIR,
  imageRelativePath,
  isManagedImagePath,
  thumbnailRelativePath,
} from "./image-paths";

/**
 * Image lifecycle orchestration (DATA_MODEL §5).
 *
 * Pure TypeScript: the filesystem and the image processor are injected, so the
 * ordering rules (import, replace, delete, orphan sweep) are unit tested with
 * fakes instead of a device.
 */

export interface ImageFileSystem {
  ensureDirectory(relativeDir: string): Promise<void>;
  exists(relativePath: string): Promise<boolean>;
  /** Moves a file from an absolute/`file://` URI into the images directory. */
  move(fromUri: string, toRelativePath: string): Promise<void>;
  remove(relativePath: string): Promise<void>;
  /** File names (not paths) inside a directory; empty when it is missing. */
  listFiles(relativeDir: string): Promise<string[]>;
}

export interface ImageProcessor {
  /** Downscales + compresses a source URI into a temp file, returning its URI. */
  process(uri: string, options: { maxSize: number; quality: number }): Promise<string>;
}

export interface ImportedImages {
  imagePath: string;
  thumbnailPath: string;
}

export interface ImageStore {
  /** Creates the images directory if needed. */
  init(): Promise<void>;
  /** Processes, stores and returns the relative paths for a new item image. */
  importFrom(uri: string, id: string): Promise<ImportedImages>;
  /** Replaces an existing item's image in place (same id ⇒ same paths). */
  replace(id: string, uri: string): Promise<ImportedImages>;
  /** Best-effort deletion; only managed paths are ever touched. */
  removeImages(paths: readonly (string | null | undefined)[]): Promise<void>;
  /** Deletes managed files no longer referenced by the database. */
  sweepOrphans(referenced: readonly string[]): Promise<string[]>;
}

export const FULL_MAX_SIZE = 1600;
export const FULL_QUALITY = 0.8;
export const THUMBNAIL_MAX_SIZE = 512;
export const THUMBNAIL_QUALITY = 0.75;

export function createImageStore(options: {
  fs: ImageFileSystem;
  processor: ImageProcessor;
}): ImageStore {
  const { fs, processor } = options;

  async function removeImages(
    paths: readonly (string | null | undefined)[],
  ): Promise<void> {
    for (const path of paths) {
      if (!path || !isManagedImagePath(path)) continue;
      try {
        await fs.remove(path);
      } catch {
        // Deletion is best-effort: the DB is the source of truth and the
        // startup sweep will retry anything left behind.
      }
    }
  }

  async function generate(id: string, uri: string): Promise<ImportedImages> {
    const fullUri = await processor.process(uri, {
      maxSize: FULL_MAX_SIZE,
      quality: FULL_QUALITY,
    });
    const thumbUri = await processor.process(uri, {
      maxSize: THUMBNAIL_MAX_SIZE,
      quality: THUMBNAIL_QUALITY,
    });

    const imagePath = imageRelativePath(id);
    const thumbnailPath = thumbnailRelativePath(id);

    try {
      await fs.move(fullUri, imagePath);
      await fs.move(thumbUri, thumbnailPath);
    } catch (error) {
      // Never leave a half-imported item behind.
      await removeImages([imagePath, thumbnailPath]);
      throw error;
    }

    return { imagePath, thumbnailPath };
  }

  return {
    init: () => fs.ensureDirectory(IMAGES_DIR),
    importFrom: (uri, id) => generate(id, uri),
    replace: (id, uri) => generate(id, uri),
    removeImages,
    sweepOrphans: async (referenced) => {
      const files = await fs.listFiles(IMAGES_DIR);
      const referencedSet = new Set(referenced);
      const removed: string[] = [];

      for (const name of files) {
        const relative = `${IMAGES_DIR}/${name}`;
        // Guard: never touch a file this app did not create.
        if (!isManagedImagePath(relative) || referencedSet.has(relative)) continue;
        try {
          await fs.remove(relative);
          removed.push(relative);
        } catch {
          // Ignore and retry on the next launch.
        }
      }

      return removed;
    },
  };
}
