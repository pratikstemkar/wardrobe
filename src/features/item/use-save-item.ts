import { useCallback } from "react";

import type { ClothingItem } from "@/core/types/clothing";
import { useCreateItem, useUpdateItem } from "@/data/hooks";
import { imageStore } from "@/files/expo-image-store";
import type { ImageFormat } from "@/files/image-paths";
import { createId } from "@/lib/ids";

import { toItemInput, type ItemFormValues } from "./item-form-schema";

/**
 * Composes the image lifecycle with the database (DATA_MODEL §5).
 *
 * The item id doubles as the image file id, so replacing a photo overwrites the
 * same paths — the database can never end up pointing at a missing file. A
 * background-removed image arrives as PNG (`format`) so its alpha is preserved.
 * If the DB write fails the freshly written files are removed.
 */
export function useCreateItemWithImage() {
  const createItem = useCreateItem();

  const save = useCallback(
    async (
      values: ItemFormValues,
      imageUri: string,
      format: ImageFormat = "jpg",
    ): Promise<ClothingItem> => {
      const id = createId();
      await imageStore.init();

      const paths = await imageStore.importFrom(imageUri, id, format);

      try {
        return await createItem.mutateAsync({ id, input: toItemInput(values, paths) });
      } catch (error) {
        await imageStore.removeImages([paths.imagePath, paths.thumbnailPath]);
        throw error;
      }
    },
    [createItem],
  );

  return { save, saving: createItem.isPending };
}

export function useReplaceItemImage() {
  const updateItem = useUpdateItem();

  const replace = useCallback(
    async (
      item: ClothingItem,
      imageUri: string,
      format: ImageFormat = "jpg",
    ): Promise<ClothingItem> => {
      await imageStore.init();
      const paths = await imageStore.replace(item.id, imageUri, format);

      return updateItem.mutateAsync({
        id: item.id,
        patch: { imagePath: paths.imagePath, thumbnailPath: paths.thumbnailPath },
      });
    },
    [updateItem],
  );

  return { replace, replacing: updateItem.isPending };
}
