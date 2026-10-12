import { Image } from "expo-image";
import { Shirt } from "lucide-react-native";
import { View } from "react-native";

import type { ClothingItem } from "@/core/types/clothing";
import { imageSourceUri } from "@/files/image-uri";
import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

export interface PieceThumbnailProps {
  item?: ClothingItem | null;
  size?: number;
  className?: string;
}

/** Square garment thumbnail with a placeholder when the item (or file) is gone. */
export function PieceThumbnail({ item, size = 64, className }: PieceThumbnailProps) {
  const { colors } = useTheme();
  const uri = item ? imageSourceUri(item.thumbnailPath ?? item.imagePath) : undefined;

  return (
    <View
      className={cn(
        "items-center justify-center overflow-hidden rounded-md border border-border bg-muted",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image source={uri} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <Shirt size={Math.round(size / 3)} color={colors.mutedForeground} />
      )}
    </View>
  );
}
