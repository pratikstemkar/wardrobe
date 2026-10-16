import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Plus, Shirt, Sparkles } from "lucide-react-native";

import { resolveSeason } from "@/core/engine/season";
import type { ClothingItem } from "@/core/types/clothing";
import type { Occasion, OutfitRole } from "@/core/types/enums";
import { OCCASION_LABELS, OCCASION_OPTIONS } from "@/core/types/labels";
import type { NewOutfitInput } from "@/core/types/outfit";
import { useItems, useSaveOutfit, useSeasonPreferences } from "@/data/hooks";
import { ExplanationList } from "@/features/outfit/explanation-list";
import { todayLocal } from "@/lib/dates";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  DetailHeader,
  EmptyState,
  Field,
  Input,
  OptionChips,
  Screen,
  ScoreBar,
  SegmentedControl,
  Text,
} from "@/ui";

import { BuilderPieceRow } from "./builder-piece-row";
import { RolePickerSheet } from "./role-picker-sheet";
import { useBuilder, type BaseKind } from "./use-builder";

const BASE_OPTIONS: readonly { value: BaseKind; label: string }[] = [
  { value: "two_piece", label: "Top + bottom" },
  { value: "one_piece", label: "One-piece" },
];

/** Pick per role, watch validity and score update live, then save the outfit. */
export function OutfitBuilder() {
  const router = useRouter();
  const { colors } = useTheme();

  const itemsQuery = useItems({ status: "available" });
  const season = useSeasonPreferences();
  const saveOutfit = useSaveOutfit();

  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [name, setName] = useState("");
  const [pickerRole, setPickerRole] = useState<OutfitRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const builder = useBuilder(occasion);
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const pickerItems = useMemo(
    () => (pickerRole ? items.filter((item) => item.category === pickerRole) : []),
    [items, pickerRole],
  );

  const selectedIds = useMemo(() => {
    if (!pickerRole) return [];
    if (pickerRole === "accessory") return builder.accessories.map((item) => item.id);
    const current = builder.itemFor(pickerRole as Exclude<OutfitRole, "accessory">);
    return current ? [current.id] : [];
  }, [pickerRole, builder]);

  const canSave = builder.validation.valid && !saveOutfit.isPending;

  const handlePick = (item: ClothingItem) => {
    builder.choose(item);
    // Accessories can take two, so keep the sheet open; everything else is single.
    if (item.category !== "accessory") setPickerRole(null);
  };

  const handleSave = async () => {
    setError(null);
    const trimmed = name.trim();
    const seasonValue = resolveSeason(todayLocal(), season.data);

    const input: NewOutfitInput = {
      name: trimmed.length > 0 ? trimmed : null,
      source: "custom",
      explanation: builder.score
        ? {
            total: builder.score.total,
            factors: builder.score.explanation,
            context: { occasion, season: seasonValue },
          }
        : null,
      items: builder.pieces.map((piece) => ({ itemId: piece.item.id, role: piece.role })),
    };

    try {
      const created = await saveOutfit.mutateAsync({
        input,
        nameBase: `${OCCASION_LABELS[occasion]} look`,
      });
      router.replace({ pathname: "/outfit/[id]", params: { id: created.id } });
    } catch {
      setError("Could not save this outfit. Please try again.");
    }
  };

  const addAccessoryRow = builder.accessories.length < builder.maxAccessories;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <DetailHeader
          title="Build an outfit"
          subtitle="Pick pieces and watch the match score"
          onBack={() => router.back()}
        />

        {itemsQuery.isLoading ? (
          <Text className="text-muted-foreground">Loading your wardrobe…</Text>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Shirt size={26} color={colors.primary} />}
            title="Nothing to build with yet"
            description="Add a few pieces to your wardrobe and you can assemble outfits here."
            action={<Button label="Add clothing" onPress={() => router.push("/add")} />}
          />
        ) : (
          <>
            <Field label="Occasion">
              <OptionChips
                options={OCCASION_OPTIONS}
                value={[occasion]}
                single
                onChange={(next) => {
                  const value = next[0];
                  if (value !== undefined) setOccasion(value);
                }}
              />
            </Field>

            <Field label="Base">
              <SegmentedControl
                options={BASE_OPTIONS}
                value={builder.base}
                onChange={builder.setBase}
              />
            </Field>

            <Card className="gap-3">
              {builder.base === "two_piece" ? (
                <>
                  <BuilderPieceRow
                    role="top"
                    item={builder.itemFor("top")}
                    required
                    onPress={() => setPickerRole("top")}
                    onClear={() => builder.clear("top")}
                  />
                  <BuilderPieceRow
                    role="bottom"
                    item={builder.itemFor("bottom")}
                    required
                    onPress={() => setPickerRole("bottom")}
                    onClear={() => builder.clear("bottom")}
                  />
                </>
              ) : (
                <BuilderPieceRow
                  role="one_piece"
                  item={builder.itemFor("one_piece")}
                  required
                  onPress={() => setPickerRole("one_piece")}
                  onClear={() => builder.clear("one_piece")}
                />
              )}

              <BuilderPieceRow
                role="outerwear"
                item={builder.itemFor("outerwear")}
                onPress={() => setPickerRole("outerwear")}
                onClear={() => builder.clear("outerwear")}
              />

              <BuilderPieceRow
                role="footwear"
                item={builder.itemFor("footwear")}
                required
                onPress={() => setPickerRole("footwear")}
                onClear={() => builder.clear("footwear")}
              />

              {builder.accessories.map((accessory) => (
                <BuilderPieceRow
                  key={accessory.id}
                  role="accessory"
                  item={accessory}
                  onPress={() => setPickerRole("accessory")}
                  onClear={() => builder.clear("accessory", accessory.id)}
                />
              ))}

              {addAccessoryRow ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add accessory"
                  onPress={() => setPickerRole("accessory")}
                  className="flex-row items-center gap-3 rounded-md border border-dashed border-border p-3 active:opacity-80"
                >
                  <View className="h-8 w-8 items-center justify-center rounded-full bg-muted">
                    <Plus size={16} color={colors.mutedForeground} />
                  </View>
                  <Text variant="label">Add accessory</Text>
                </Pressable>
              ) : null}
            </Card>

            {builder.validation.valid ? (
              builder.score ? (
                <Card className="gap-3">
                  <View className="flex-row items-center justify-between">
                    <Text variant="subheading">Match preview</Text>
                    <Text className="text-muted-foreground">
                      {Math.round(builder.score.total * 100)}%
                    </Text>
                  </View>
                  <ScoreBar value={builder.score.total} />
                  <ExplanationList factors={builder.score.explanation} limit={3} />
                </Card>
              ) : null
            ) : (
              <Card className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Sparkles size={16} color={colors.primary} />
                  <Text variant="label">Finish the look</Text>
                </View>
                {builder.validation.issues.map((issue) => (
                  <Text key={issue.code} className="text-muted-foreground">
                    {issue.message}
                  </Text>
                ))}
              </Card>
            )}

            {error ? <Text className="text-destructive">{error}</Text> : null}

            <Field label="Name (optional)">
              <Input
                value={name}
                onChangeText={setName}
                placeholder={`${OCCASION_LABELS[occasion]} look`}
                maxLength={80}
              />
            </Field>

            <Button
              block
              label="Save outfit"
              loading={saveOutfit.isPending}
              disabled={!canSave}
              onPress={() => void handleSave()}
            />
          </>
        )}
      </View>

      <RolePickerSheet
        visible={pickerRole !== null}
        role={pickerRole}
        items={pickerItems}
        selectedIds={selectedIds}
        onPick={handlePick}
        onClose={() => setPickerRole(null)}
      />
    </Screen>
  );
}
