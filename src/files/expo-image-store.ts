import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import {
  createImageStore,
  type ImageFileSystem,
  type ImageProcessor,
} from "./image-store";

/**
 * Real filesystem adapter (expo-file-system new File/Directory API). All paths
 * are resolved against the app-private document directory at call time.
 */
const expoFileSystem: ImageFileSystem = {
  ensureDirectory: async (relativeDir) => {
    const directory = new Directory(Paths.document, relativeDir);
    if (!directory.exists) {
      directory.create({ intermediates: true, idempotent: true });
    }
  },
  exists: async (relativePath) => new File(Paths.document, relativePath).exists,
  move: async (fromUri, toRelativePath) => {
    const source = new File(fromUri);
    const destination = new File(Paths.document, toRelativePath);
    await source.move(destination, { overwrite: true });
  },
  remove: async (relativePath) => {
    const file = new File(Paths.document, relativePath);
    if (file.exists) file.delete();
  },
  listFiles: async (relativeDir) => {
    const directory = new Directory(Paths.document, relativeDir);
    if (!directory.exists) return [];
    return directory.list().map((entry) => Paths.basename(entry.uri));
  },
  toUri: (relativePath) => new File(Paths.document, relativePath).uri,
};

/** Resize + compression via expo-image-manipulator's context API. */
const expoImageProcessor: ImageProcessor = {
  process: async (uri, { maxSize, quality, format }) => {
    const context = ImageManipulator.manipulate(uri);
    context.resize({ width: maxSize });
    const image = await context.renderAsync();
    const result = await image.saveAsync({
      compress: quality,
      format: format === "png" ? SaveFormat.PNG : SaveFormat.JPEG,
    });
    return result.uri;
  },
};

export const imageStore = createImageStore({
  fs: expoFileSystem,
  processor: expoImageProcessor,
});
