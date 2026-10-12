import { useCallback } from "react";

import type { ClothingItem } from "@/core/types/clothing";
import { useCreateItem, useUpdateItem } from "@/data/hooks";
import { imageStore } from "@/files/expo-image-store";
import { createId } from "@/lib/ids";

import { toItemInput, type ItemFormValues } from "./item-form-schema";

/**
 * Composes the image lifecycle with the database (DATA_MODEL §5).
 *
 * The item id doubles as the image file id, so replacing a photo overwrites the
 * same paths — the database can never end up pointing at a missing file.
 * If the DB write fails the freshly written files are removed.
 */
export function useCreateItemWithImage() {
  const createItem = useCreateItem();

  const save = useCallback(
    async (values: ItemFormValues, imageUri: string): Promise<ClothingItem> => {
      const id = createId();
      await imageStore.init();

      const paths = await imageStore.importFrom(imageUri, id);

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
    async (item: ClothingItem, imageUri: string): Promise<ClothingItem> => {
      await imageStore.init();
      const paths = await imageStore.replace(item.id, imageUri);

      return updateItem.mutateAsync({
        id: item.id,
        patch: { imagePath: paths.imagePath, thumbnailPath: paths.thumbnailPath },
      });
    },
    [updateItem],
  );

  return { replace, replacing: updateItem.isPending };
}
