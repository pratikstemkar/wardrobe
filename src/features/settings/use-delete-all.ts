import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useRepositories } from "@/data/provider";
import { imageStore } from "@/files/expo-image-store";
import { useTheme } from "@/theme";
import { DEFAULT_PALETTE_ID } from "@/theme/palettes";

/**
 * Deletes every row and every stored image, then resets in-memory state. The
 * app stays fully usable afterwards (it simply looks freshly installed).
 */
export function useDeleteAllData() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();
  const { setPaletteId } = useTheme();

  return useMutation({
    mutationFn: async () => {
      await repositories.backup.wipe();
      // An empty referenced set removes every managed image file.
      await imageStore.sweepOrphans([]);
      setPaletteId(DEFAULT_PALETTE_ID);
      queryClient.clear();
    },
  });
}
