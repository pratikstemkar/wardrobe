import { createHash } from "node:crypto";

import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  createBackup,
  encodeUtf8,
  parseBackup,
  toArchivePath,
  toStoredPath,
  zipArchive,
  type ArchiveFiles,
  type BackupDump,
  type BackupManifest,
} from "@/backup";

const hash = async (bytes: Uint8Array): Promise<string> =>
  createHash("sha256").update(Buffer.from(bytes)).digest("hex");

function sampleDump(): BackupDump {
  return {
    items: [
      {
        id: "item-1",
        name: "Tee",
        category: "top",
        subcategory: null,
        image_path: "images/items/item-1.jpg",
        thumbnail_path: "images/items/item-1.thumb.jpg",
        primary_color: "white",
        primary_color_hex: "#F7F5F1",
        secondary_colors: "[]",
        pattern: "solid",
        formality: 2,
        seasons: '["all"]',
        occasions: "[]",
        fit: null,
        material: null,
        status: "available",
        is_favorite: 0,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      },
    ],
    outfits: [],
    outfitItems: [],
    history: [],
    feedback: [],
    weights: [],
    settings: [{ key: "theme.mode", value: '"dark"', updated_at: "2026-01-01T00:00:00.000Z" }],
    shopping: [],
  };
}

function buildManifest(overrides: Partial<BackupManifest> = {}): BackupManifest {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: 1,
    appVersion: "1.0.0",
    createdAt: "2026-01-01T00:00:00.000Z",
    counts: { items: 1, outfits: 0, history: 0 },
    images: [],
    ...overrides,
  };
}

function archive(parts: {
  manifest?: unknown;
  data?: unknown;
  files?: ArchiveFiles;
}): Uint8Array {
  const files: ArchiveFiles = { ...(parts.files ?? {}) };
  if (parts.manifest !== undefined) {
    files["manifest.json"] = encodeUtf8(JSON.stringify(parts.manifest));
  }
  if (parts.data !== undefined) {
    files["data.json"] = encodeUtf8(JSON.stringify(parts.data));
  }
  return zipArchive(files);
}

describe("backup paths", () => {
  it("flattens stored paths into the archive and back", () => {
    expect(toArchivePath("images/items/abc.jpg")).toBe("images/abc.jpg");
    expect(toStoredPath("images/abc.jpg")).toBe("images/items/abc.jpg");
  });

  it("rejects traversal and foreign entries", () => {
    expect(() => toStoredPath("images/../evil.jpg")).toThrow();
    expect(() => toStoredPath("images/notes.txt")).toThrow();
    expect(() => toStoredPath("/etc/passwd")).toThrow();
  });
});

describe("backup export/import", () => {
  it("round-trips data and images", async () => {
    const dump = sampleDump();
    const images = {
      "images/items/item-1.jpg": new Uint8Array([1, 2, 3, 4]),
      "images/items/item-2.png": new Uint8Array([9, 8, 7]),
    };

    const created = await createBackup({
      dump,
      schemaVersion: 1,
      appVersion: "1.0.0",
      createdAt: "2026-01-01T00:00:00.000Z",
      images,
      hash,
    });

    expect(created.fileName).toMatch(/^wardrobe-backup-\d{8}-\d{4}\.zip$/);
    expect(created.manifest.counts.items).toBe(1);

    const parsed = await parseBackup(created.bytes, hash);

    expect(parsed.dump).toEqual(dump);
    expect(Object.keys(parsed.images).sort()).toEqual([
      "images/items/item-1.jpg",
      "images/items/item-2.png",
    ]);
    expect(parsed.images["images/items/item-1.jpg"]).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("rejects an archive that is not a zip", async () => {
    await expect(parseBackup(new Uint8Array([1, 2, 3]), hash)).rejects.toThrow(
      /valid backup archive/,
    );
  });

  it("rejects an archive with no manifest", async () => {
    const bytes = archive({ data: sampleDump() });
    await expect(parseBackup(bytes, hash)).rejects.toThrow(/missing its manifest/);
  });

  it("rejects a backup from a newer app version", async () => {
    const bytes = archive({
      manifest: buildManifest({ formatVersion: BACKUP_FORMAT_VERSION + 1 }),
      data: sampleDump(),
    });
    await expect(parseBackup(bytes, hash)).rejects.toThrow(/newer version/);
  });

  it("rejects an unsafe image path", async () => {
    const bytes = archive({
      manifest: buildManifest({
        images: [{ path: "images/../evil.jpg", sha256: "x" }],
      }),
      data: sampleDump(),
      files: { "images/../evil.jpg": new Uint8Array([1]) },
    });
    await expect(parseBackup(bytes, hash)).rejects.toThrow(/unsafe image path/);
  });

  it("rejects an image whose checksum does not match", async () => {
    const imageBytes = new Uint8Array([1, 2, 3]);
    const bytes = archive({
      manifest: buildManifest({
        images: [{ path: "images/item-1.jpg", sha256: "deadbeef" }],
      }),
      data: sampleDump(),
      files: { "images/item-1.jpg": imageBytes },
    });
    await expect(parseBackup(bytes, hash)).rejects.toThrow(/integrity check/);
  });

  it("refuses to export an oversized image", async () => {
    await expect(
      createBackup({
        dump: sampleDump(),
        schemaVersion: 1,
        appVersion: "1.0.0",
        createdAt: "2026-01-01T00:00:00.000Z",
        images: { "images/items/big.jpg": new Uint8Array(20 * 1024 * 1024 + 1) },
        hash,
      }),
    ).rejects.toThrow(/too large/);
  });
});
