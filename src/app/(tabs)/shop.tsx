import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Plus, ScanLine, ShoppingBag, Sparkles } from "lucide-react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import { shoppingBudget, type ShoppingItem } from "@/core/types/shopping";
import { SHOPPING_PRIORITY_RANK } from "@/core/types/labels";
import {
  useCreateShoppingItem,
  useMarkShoppingBought,
  useShoppingItems,
} from "@/data/hooks";
import { GapSuggestionCard } from "@/features/shopping/gap-suggestion-card";
import { formatMoney } from "@/features/shopping/format";
import { ShoppingRow } from "@/features/shopping/shopping-row";
import { useGapSuggestions } from "@/features/shopping/use-gap-suggestions";
import { nowIso } from "@/lib/dates";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Screen,
  ScreenHeader,
  Sheet,
  Skeleton,
  Stat,
  Text,
} from "@/ui";

const SINGULAR: Record<ShoppingItem["category"], string> = {
  top: "top",
  bottom: "bottom",
  one_piece: "one-piece",
  outerwear: "outerwear",
  footwear: "footwear",
  accessory: "accessory",
};

export default function ShoppingScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const itemsQuery = useShoppingItems();
  const createItem = useCreateShoppingItem();
  const markBought = useMarkShoppingBought();
  const { suggestions, isLoading: gapsLoading } = useGapSuggestions();

  const [boughtTarget, setBoughtTarget] = useState<ShoppingItem | null>(null);
  const [paidDraft, setPaidDraft] = useState("");

  const all = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);
  const budget = useMemo(() => shoppingBudget(all), [all]);

  const toBuy = useMemo(
    () =>
      all
        .filter((item) => item.status === "to_buy")
        .sort(
          (a, b) =>
            SHOPPING_PRIORITY_RANK[a.priority] - SHOPPING_PRIORITY_RANK[b.priority] ||
            b.createdAt.localeCompare(a.createdAt),
        ),
    [all],
  );
  const bought = useMemo(() => all.filter((item) => item.status === "bought"), [all]);
  const skipped = useMemo(() => all.filter((item) => item.status === "skipped"), [all]);

  const openBought = (item: ShoppingItem) => {
    setPaidDraft(item.priceEstimate != null ? String(item.priceEstimate) : "");
    setBoughtTarget(item);
  };

  const confirmBought = () => {
    if (!boughtTarget) return;
    const parsed = Number.parseFloat(paidDraft.replace(/[^0-9.]/g, ""));
    markBought.mutate({
      id: boughtTarget.id,
      pricePaid: Number.isFinite(parsed) ? parsed : null,
      boughtAt: nowIso(),
    });
    setBoughtTarget(null);
  };

  const empty = toBuy.length === 0 && bought.length === 0 && skipped.length === 0;

  return (
    <Screen>
      <View className="gap-5 pt-4">
        <ScreenHeader
          caption="SHOP"
          title="Shopping"
          description="Plan what to buy, and check it against the wardrobe you already own."
        />

        {itemsQuery.isLoading ? (
          <View className="gap-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </View>
        ) : (
          <>
            <View className="flex-row gap-2">
              <Stat label="To buy" value={budget.plannedCount} />
              <Stat label="Planned" value={formatMoney(budget.planned)} />
              <Stat label="Bought" value={budget.boughtCount} />
              <Stat label="Spent" value={formatMoney(budget.spent)} />
            </View>

            <View className="gap-2">
              <Button
                block
                label="Shop in store"
                icon={<ScanLine size={18} color={colors.primaryForeground} />}
                onPress={() => router.push("/shop/in-store")}
              />
              <Button
                variant="outline"
                block
                label="Add an item"
                icon={<Plus size={18} color={colors.foreground} />}
                onPress={() => router.push("/shop/item")}
              />
            </View>

            {!gapsLoading && suggestions.length > 0 ? (
              <View className="gap-3">
                <View className="flex-row items-center gap-2">
                  <Sparkles size={16} color={colors.primary} />
                  <Text variant="label" className="text-muted-foreground">
                    Suggested for you
                  </Text>
                </View>
                {suggestions.map((suggestion) => (
                  <GapSuggestionCard
                    key={suggestion.id}
                    suggestion={suggestion}
                    adding={createItem.isPending}
                    onAdd={() => {
                      const singular = SINGULAR[suggestion.category];
                      const colorLabel =
                        suggestion.colors.length > 0
                          ? COLOR_BY_ID[suggestion.colors[0]].label
                          : null;
                      createItem.mutate({
                        name: colorLabel ? `${colorLabel} ${singular}` : `New ${singular}`,
                        category: suggestion.category,
                        colors: suggestion.colors,
                        priority: suggestion.priority,
                        source: "gap",
                        reason: suggestion.reason,
                      });
                    }}
                  />
                ))}
              </View>
            ) : null}

            {empty ? (
              <EmptyState
                icon={<ShoppingBag size={26} color={colors.primary} />}
                title="Nothing on your list yet"
                description="Add what you're hunting for, or use Shop in store to check a piece before you buy."
                action={<Button label="Add an item" onPress={() => router.push("/shop/item")} />}
              />
            ) : null}

            {toBuy.length > 0 ? (
              <View className="gap-3">
                <Text variant="label" className="text-muted-foreground">
                  To buy
                </Text>
                {toBuy.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onPress={() => router.push({ pathname: "/shop/item", params: { id: item.id } })}
                    onBought={() => openBought(item)}
                  />
                ))}
              </View>
            ) : null}

            {bought.length > 0 ? (
              <View className="gap-3">
                <Text variant="label" className="text-muted-foreground">
                  Bought
                </Text>
                {bought.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onPress={() => router.push({ pathname: "/shop/item", params: { id: item.id } })}
                    onMoveToWardrobe={() => router.push("/add")}
                  />
                ))}
              </View>
            ) : null}

            {skipped.length > 0 ? (
              <View className="gap-3">
                <Text variant="label" className="text-muted-foreground">
                  Skipped
                </Text>
                {skipped.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onPress={() => router.push({ pathname: "/shop/item", params: { id: item.id } })}
                  />
                ))}
              </View>
            ) : null}

            {!empty && toBuy.length === 0 ? (
              <Card className="gap-1">
                <Text variant="label">All caught up</Text>
                <Text className="text-muted-foreground">
                  Nothing left to buy. Add an item or check a piece in store.
                </Text>
              </Card>
            ) : null}
          </>
        )}
      </View>

      <Sheet
        visible={boughtTarget !== null}
        onClose={() => setBoughtTarget(null)}
        title="Mark as bought"
      >
        <View className="gap-4">
          <Text className="text-muted-foreground">{boughtTarget?.name}</Text>
          <Input
            label="Price paid"
            value={paidDraft}
            onChangeText={setPaidDraft}
            placeholder="0.00"
            keyboardType="decimal-pad"
            maxLength={12}
          />
          <Button
            block
            label="Save purchase"
            loading={markBought.isPending}
            onPress={confirmBought}
          />
        </View>
      </Sheet>
    </Screen>
  );
}
