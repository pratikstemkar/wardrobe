import { Pressable, View } from "react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import { CATEGORY_LABELS, SHOPPING_PRIORITY_LABELS } from "@/core/types/labels";
import type { ShoppingItem } from "@/core/types/shopping";
import { Button, Card, ColorSwatch, Chip, Text } from "@/ui";

import { formatMoney } from "./format";

export interface ShoppingRowProps {
  item: ShoppingItem;
  /** Opens the edit screen. */
  onPress?: () => void;
  /** To-buy only: record the purchase. */
  onBought?: () => void;
  /** Bought only: start adding it to the wardrobe. */
  onMoveToWardrobe?: () => void;
}

/** One shopping-list entry, with the actions relevant to its status. */
export function ShoppingRow({ item, onPress, onBought, onMoveToWardrobe }: ShoppingRowProps) {
  const colors = item.colors.map((color) => COLOR_BY_ID[color].label).join(", ");

  const body = (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-0.5">
          <Text variant="label" numberOfLines={1}>
            {item.name}
          </Text>
          <Text variant="caption">
            {CATEGORY_LABELS[item.category]}
            {colors ? ` · ${colors}` : ""}
          </Text>
        </View>
        {item.status === "to_buy" ? (
          <Chip label={SHOPPING_PRIORITY_LABELS[item.priority]} />
        ) : item.status === "bought" ? (
          <Text variant="label">
            {item.pricePaid != null ? formatMoney(item.pricePaid) : "Bought"}
          </Text>
        ) : (
          <Text variant="caption">Skipped</Text>
        )}
      </View>

      {item.colors.length > 0 ? (
        <View className="flex-row gap-1.5">
          {item.colors.map((color) => (
            <ColorSwatch key={color} color={color} size={16} />
          ))}
        </View>
      ) : null}

      {item.reason ? <Text variant="caption">{item.reason}</Text> : null}

      {item.status === "to_buy" && item.priceEstimate != null ? (
        <Text variant="caption">Around {formatMoney(item.priceEstimate)}</Text>
      ) : null}

      {item.status === "to_buy" && onBought ? (
        <Button size="sm" variant="outline" label="Mark as bought" onPress={onBought} />
      ) : null}

      {item.status === "bought" && !item.itemId && onMoveToWardrobe ? (
        <Button
          size="sm"
          variant="outline"
          label="Add photo & save to wardrobe"
          onPress={onMoveToWardrobe}
        />
      ) : null}
    </Card>
  );

  if (!onPress) return body;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={onPress}
      className="active:opacity-80"
    >
      {body}
    </Pressable>
  );
}
