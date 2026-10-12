import { View } from "react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitRole } from "@/core/types/enums";
import { CATEGORY_LABELS } from "@/core/types/labels";
import { cn } from "@/lib/cn";
import { Button, ColorSwatch, Text } from "@/ui";

import { PieceThumbnail } from "./piece-thumbnail";

export interface OutfitPieceRowProps {
  role: OutfitRole;
  /** Missing when the item has been deleted since the outfit was saved. */
  item: ClothingItem | null;
  onSwap?: () => void;
  swapping?: boolean;
  className?: string;
}

export function OutfitPieceRow({ role, item, onSwap, swapping, className }: OutfitPieceRowProps) {
  return (
    <View
      className={cn(
        "flex-row items-center gap-3 rounded-md border border-border bg-card p-3",
        className,
      )}
    >
      <PieceThumbnail item={item} size={56} />

      <View className="flex-1 gap-0.5">
        <Text variant="caption">{CATEGORY_LABELS[role]}</Text>
        <Text variant="label" numberOfLines={1}>
          {item ? item.name : "Item removed"}
        </Text>
        {item ? (
          <View className="flex-row items-center gap-2">
            <ColorSwatch color={item.primaryColor} size={10} />
            <Text variant="caption">{COLOR_BY_ID[item.primaryColor].label}</Text>
          </View>
        ) : null}
      </View>

      {onSwap ? (
        <Button
          variant="ghost"
          size="sm"
          label="Swap"
          loading={swapping}
          disabled={swapping}
          onPress={onSwap}
        />
      ) : null}
    </View>
  );
}
