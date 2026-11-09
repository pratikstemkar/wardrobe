import {
  assertSafeImageId,
  DEFAULT_IMAGE_FORMAT,
  IMAGES_DIR,
  imageRelativePath,
  isManagedImagePath,
  removalCandidatesFor,
  thumbnailRelativePath,
  type ImageFormat,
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
  /** Absolute/`file://` URI for a stored relative path (feeds the processor). */
  toUri(relativePath: string): string;
}

export interface ImageProcessor {
  /**
   * Downscales + compresses a source URI into a temp file, returning its URI.
   * `format` is `png` when the source has an alpha channel (background removed)
   * so transparency is preserved; JPEG cannot store alpha.
   */
  process(
    uri: string,
    options: { maxSize: number; quality: number; format: ImageFormat },
  ): Promise<string>;
}

export interface ImportedImages {
  imagePath: string;
  thumbnailPath: string;
}

export interface ImageStore {
  /** Creates the images directory if needed. */
  init(): Promise<void>;
  /** Processes, stores and returns the relative paths for a new item image. */
  importFrom(uri: string, id: string, format?: ImageFormat): Promise<ImportedImages>;
  /** Replaces an existing item's image (may switch format, e.g. jpg → png). */
  replace(id: string, uri: string, format?: ImageFormat): Promise<ImportedImages>;
  /** Best-effort deletion; only managed paths are ever touched. */
  removeImages(paths: readonly (string | null | undefined)[]): Promise<void>;
  /** Deletes managed files no longer referenced by the database. */
  sweepOrphans(referenced: readonly string[]): Promise<string[]>;
  /**
   * Regenerates a thumbnail from an already-stored full image and returns its
   * relative path. Used when restoring a backup that ships full images only.
   */
  regenerateThumbnail(imagePath: string, format?: ImageFormat): Promise<string>;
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

  async function generate(
    id: string,
    uri: string,
    format: ImageFormat,
  ): Promise<ImportedImages> {
    // Both renditions are independent native work — run them concurrently.
    const [fullUri, thumbUri] = await Promise.all([
      processor.process(uri, { maxSize: FULL_MAX_SIZE, quality: FULL_QUALITY, format }),
      processor.process(uri, {
        maxSize: THUMBNAIL_MAX_SIZE,
        quality: THUMBNAIL_QUALITY,
        format,
      }),
    ]);

    const imagePath = imageRelativePath(id, format);
    const thumbnailPath = thumbnailRelativePath(id, format);

    try {
      await fs.move(fullUri, imagePath);
      await fs.move(thumbUri, thumbnailPath);
    } catch (error) {
      // Never leave a half-imported item behind.
      await removeImages([imagePath, thumbnailPath]);
      throw error;
    }

    // A replace can switch format (jpg ↔ png); drop the stale counterpart files
    // so the id never owns two encodings at once. Best-effort — the startup
    // orphan sweep is the backstop.
    await removeImages(
      removalCandidatesFor(id).filter(
        (path) => path !== imagePath && path !== thumbnailPath,
      ),
    );

    return { imagePath, thumbnailPath };
  }

  return {
    init: () => fs.ensureDirectory(IMAGES_DIR),
    importFrom: (uri, id, format = DEFAULT_IMAGE_FORMAT) => generate(id, uri, format),
    replace: (id, uri, format = DEFAULT_IMAGE_FORMAT) => generate(id, uri, format),
    removeImages,
    regenerateThumbnail: async (imagePath, format = DEFAULT_IMAGE_FORMAT) => {
      const fileName = imagePath.slice(imagePath.lastIndexOf("/") + 1);
      const id = fileName.replace(/\.(jpg|png)$/, "");
      assertSafeImageId(id);

      const thumbUri = await processor.process(fs.toUri(imagePath), {
        maxSize: THUMBNAIL_MAX_SIZE,
        quality: THUMBNAIL_QUALITY,
        format,
      });
      const thumbnailPath = thumbnailRelativePath(id, format);
      await fs.move(thumbUri, thumbnailPath);
      return thumbnailPath;
    },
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
