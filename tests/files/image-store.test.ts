import {
  createImageStore,
  FULL_MAX_SIZE,
  THUMBNAIL_MAX_SIZE,
  type ImageFileSystem,
  type ImageProcessor,
} from "@/files/image-store";
import { IMAGES_DIR } from "@/files/image-paths";

/** In-memory filesystem keyed by relative path. */
class FakeFileSystem implements ImageFileSystem {
  readonly files = new Map<string, string>();
  readonly directories = new Set<string>();
  failMovesAfter = Number.POSITIVE_INFINITY;
  private moveCount = 0;

  async ensureDirectory(relativeDir: string): Promise<void> {
    this.directories.add(relativeDir);
  }

  async exists(relativePath: string): Promise<boolean> {
    return this.files.has(relativePath);
  }

  async move(fromUri: string, toRelativePath: string): Promise<void> {
    this.moveCount += 1;
    if (this.moveCount > this.failMovesAfter) {
      throw new Error(`move refused: ${toRelativePath}`);
    }
    const content = this.files.get(fromUri);
    if (content === undefined) {
      throw new Error(`missing source: ${fromUri}`);
    }
    this.files.delete(fromUri);
    this.files.set(toRelativePath, content);
  }

  async remove(relativePath: string): Promise<void> {
    this.files.delete(relativePath);
  }

  async listFiles(relativeDir: string): Promise<string[]> {
    const prefix = `${relativeDir}/`;
    return [...this.files.keys()]
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length));
  }

  toUri(relativePath: string): string {
    return relativePath;
  }
}

function createFakeProcessor(fs: FakeFileSystem) {
  const calls: number[] = [];
  const processor: ImageProcessor = {
    async process(uri, { maxSize }) {
      calls.push(maxSize);
      const temp = `${uri}#${maxSize}`;
      fs.files.set(temp, `processed:${maxSize}`);
      return temp;
    },
  };
  return { processor, calls };
}

describe("image store", () => {
  it("imports a picked image as a full image plus thumbnail", async () => {
    const fs = new FakeFileSystem();
    const { processor, calls } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    const result = await store.importFrom("file:///tmp/pick.jpg", "abc");

    expect(result).toEqual({
      imagePath: "images/items/abc.jpg",
      thumbnailPath: "images/items/abc.thumb.jpg",
    });
    expect(calls).toEqual([FULL_MAX_SIZE, THUMBNAIL_MAX_SIZE]);
    expect(await fs.exists("images/items/abc.jpg")).toBe(true);
    expect(await fs.exists("images/items/abc.thumb.jpg")).toBe(true);
    // Nothing left in the temp location.
    expect(fs.files.has("file:///tmp/pick.jpg#1600")).toBe(false);
  });

  it("cleans up a half-finished import when a move fails", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    fs.failMovesAfter = 1; // full image moves, thumbnail move fails

    await expect(store.importFrom("file:///tmp/pick.jpg", "abc")).rejects.toThrow();

    expect(await fs.exists("images/items/abc.jpg")).toBe(false);
    expect(await fs.exists("images/items/abc.thumb.jpg")).toBe(false);
  });

  it("replaces an image in place for the same id", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    await store.importFrom("file:///tmp/one.jpg", "abc");
    fs.files.set("images/items/abc.jpg", "old-bytes");

    await store.replace("abc", "file:///tmp/two.jpg");

    expect(fs.files.get("images/items/abc.jpg")).toBe(`processed:${FULL_MAX_SIZE}`);
  });

  it("stores transparent images as png", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    const result = await store.importFrom("file:///tmp/cutout.png", "abc", "png");

    expect(result).toEqual({
      imagePath: "images/items/abc.png",
      thumbnailPath: "images/items/abc.thumb.png",
    });
    expect(await fs.exists("images/items/abc.png")).toBe(true);
    expect(await fs.exists("images/items/abc.thumb.png")).toBe(true);
  });

  it("drops the stale jpg files when replacing with png", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    await store.importFrom("file:///tmp/one.jpg", "abc");
    expect(await fs.exists("images/items/abc.jpg")).toBe(true);

    await store.replace("abc", "file:///tmp/cutout.png", "png");

    expect(await fs.exists("images/items/abc.jpg")).toBe(false);
    expect(await fs.exists("images/items/abc.thumb.jpg")).toBe(false);
    expect(await fs.exists("images/items/abc.png")).toBe(true);
  });

  it("removes only managed paths", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    await store.importFrom("file:///tmp/pick.jpg", "abc");
    fs.files.set("images/items/foreign.txt", "keep me");

    await store.removeImages([
      "images/items/abc.jpg",
      "images/items/abc.thumb.jpg",
      "images/items/foreign.txt",
      "/etc/passwd",
      null,
      undefined,
    ]);

    expect(await fs.exists("images/items/abc.jpg")).toBe(false);
    expect(await fs.exists("images/items/abc.thumb.jpg")).toBe(false);
    expect(await fs.exists("images/items/foreign.txt")).toBe(true);
  });

  it("sweeps only unreferenced managed files", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    fs.files.set(`${IMAGES_DIR}/keep.jpg`, "keep");
    fs.files.set(`${IMAGES_DIR}/keep.thumb.jpg`, "keep-thumb");
    fs.files.set(`${IMAGES_DIR}/orphan.jpg`, "orphan");
    fs.files.set(`${IMAGES_DIR}/orphan.thumb.jpg`, "orphan-thumb");
    fs.files.set(`${IMAGES_DIR}/notes.txt`, "not ours");

    const removed = await store.sweepOrphans([
      `${IMAGES_DIR}/keep.jpg`,
      `${IMAGES_DIR}/keep.thumb.jpg`,
    ]);

    expect(removed.sort()).toEqual([
      `${IMAGES_DIR}/orphan.jpg`,
      `${IMAGES_DIR}/orphan.thumb.jpg`,
    ]);
    expect(await fs.exists(`${IMAGES_DIR}/keep.jpg`)).toBe(true);
    expect(await fs.exists(`${IMAGES_DIR}/orphan.jpg`)).toBe(false);
    expect(await fs.exists(`${IMAGES_DIR}/notes.txt`)).toBe(true);
  });

  it("does nothing when the images directory has never been created", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    expect(await store.sweepOrphans([])).toEqual([]);
  });

  it("creates the images directory on init", async () => {
    const fs = new FakeFileSystem();
    const { processor } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    await store.init();

    expect(fs.directories.has(IMAGES_DIR)).toBe(true);
  });

  it("regenerates a thumbnail from a stored full image", async () => {
    const fs = new FakeFileSystem();
    const { processor, calls } = createFakeProcessor(fs);
    const store = createImageStore({ fs, processor });

    fs.files.set("images/items/abc.jpg", "full-bytes");

    const thumb = await store.regenerateThumbnail("images/items/abc.jpg");

    expect(thumb).toBe("images/items/abc.thumb.jpg");
    expect(calls).toEqual([THUMBNAIL_MAX_SIZE]);
    expect(fs.files.get("images/items/abc.thumb.jpg")).toBe(`processed:${THUMBNAIL_MAX_SIZE}`);
  });
});
