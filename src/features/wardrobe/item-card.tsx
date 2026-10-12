import { Image } from "expo-image";
import { Shirt } from "lucide-react-native";
import { Pressable, View } from "react-native";

import type { ClothingItem } from "@/core/types/clothing";
import { STATUS_LABELS, categoryLabel } from "@/core/types/labels";
import { imageSourceUri } from "@/files/image-uri";
import { useTheme } from "@/theme";
import { ColorSwatch, Text } from "@/ui";

export interface ItemCardProps {
  item: ClothingItem;
  onPress: () => void;
}

export function ItemCard({ item, onPress }: ItemCardProps) {
  const { colors } = useTheme();
  const uri = imageSourceUri(item.thumbnailPath ?? item.imagePath);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={onPress}
      className="flex-1 overflow-hidden rounded-lg border border-border bg-card active:opacity-80"
    >
      <View className="aspect-square w-full items-center justify-center bg-muted">
        {uri ? (
          <Image
            source={uri}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <Shirt size={28} color={colors.mutedForeground} />
        )}
      </View>

      <View className="gap-1 p-3">
        <Text variant="label" numberOfLines={1}>
          {item.name}
        </Text>
        <View className="flex-row items-center gap-2">
          <ColorSwatch color={item.primaryColor} size={12} />
          <Text variant="caption" numberOfLines={1} className="flex-1">
            {categoryLabel(item.category)}
          </Text>
        </View>
        {item.status !== "available" ? (
          <Text variant="caption" className="text-primary">
            {STATUS_LABELS[item.status]}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
