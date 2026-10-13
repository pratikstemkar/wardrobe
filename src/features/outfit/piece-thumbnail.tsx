import { useState } from "react";
import { Image } from "expo-image";
import { Shirt } from "lucide-react-native";
import { View } from "react-native";

import type { ClothingItem } from "@/core/types/clothing";
import { imageSourceUri } from "@/files/image-uri";
import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

export interface PieceThumbnailProps {
  item?: ClothingItem | null;
  /**
   * Snapshot fallback for history, where the source item (and possibly its
   * file) may already be gone.
   */
  imagePath?: string | null;
  thumbnailPath?: string | null;
  size?: number;
  className?: string;
}

/**
 * Square garment thumbnail with a placeholder when the item, its file or its
 * on-disk photo is missing. A failed load is remembered per path, so replacing
 * a photo retries automatically.
 */
export function PieceThumbnail({
  item,
  imagePath,
  thumbnailPath,
  size = 64,
  className,
}: PieceThumbnailProps) {
  const { colors } = useTheme();
  const [failedPath, setFailedPath] = useState<string | null>(null);

  const path = item ? (item.thumbnailPath ?? item.imagePath) : (thumbnailPath ?? imagePath ?? null);
  const uri = path && failedPath !== path ? imageSourceUri(path) : undefined;

  return (
    <View
      className={cn(
        "items-center justify-center overflow-hidden rounded-md border border-border bg-muted",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image
          source={uri}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          onError={() => setFailedPath(path)}
        />
      ) : (
        <Shirt size={Math.round(size / 3)} color={colors.mutedForeground} />
      )}
    </View>
  );
}
