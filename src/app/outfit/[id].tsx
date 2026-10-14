import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronLeft, Heart, Pencil, ThumbsDown, ThumbsUp } from "lucide-react-native";

import { explainCandidate, scoreCandidate } from "@/core/engine";
import { resolveSeason } from "@/core/engine/season";
import type { OutfitCandidate } from "@/core/engine/types";
import { COLOR_BY_ID } from "@/core/color/palette";
import type { ClothingItem } from "@/core/types/clothing";
import type { FeedbackSignal, OutfitRole } from "@/core/types/enums";
import { CATEGORY_LABELS } from "@/core/types/labels";
import type { OutfitItemRef } from "@/core/types/outfit";
import {
  useItems,
  useOutfit,
  useOutfitFeedback,
  useRecentHistory,
  useRecordFeedback,
  useRecordWear,
  useRenameOutfit,
  useReplaceOutfitItems,
  useSeasonPreferences,
  useSetOutfitFavorite,
} from "@/data/hooks";
import { useScoringContext } from "@/features/engine/use-scoring-context";
import { ExplanationList } from "@/features/outfit/explanation-list";
import { OutfitPieceRow } from "@/features/outfit/outfit-piece-row";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";
import { snapshotFromItems } from "@/features/outfit/outfit-utils";
import { nowIso, todayLocal } from "@/lib/dates";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  ColorSwatch,
  EmptyState,
  Input,
  ScoreBar,
  Screen,
  Sheet,
  Skeleton,
  Text,
} from "@/ui";

export default function OutfitDetailsScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const outfitId = params.id ?? "";
  const router = useRouter();
  const { colors } = useTheme();

  const outfitQuery = useOutfit(outfitId);
  const itemsQuery = useItems();
  const feedbackQuery = useOutfitFeedback(outfitId);
  const historyQuery = useRecentHistory(50);
  const seasonPreferences = useSeasonPreferences();
  const setFavorite = useSetOutfitFavorite();
  const replaceItems = useReplaceOutfitItems();
  const renameOutfit = useRenameOutfit();
  const recordFeedback = useRecordFeedback();
  const recordWear = useRecordWear();

  const [swapRole, setSwapRole] = useState<OutfitRole | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  const outfit = outfitQuery.data;
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item] as const)),
    [items],
  );

  const pieces = useMemo(
    () =>
      (outfit?.items ?? []).map((ref) => ({
        role: ref.role,
        item: itemsById.get(ref.itemId) ?? null,
      })),
    [outfit, itemsById],
  );

  /** Only pieces whose item still exists can be scored. */
  const resolved = useMemo(
    () => pieces.flatMap((piece) => (piece.item ? [{ role: piece.role, item: piece.item }] : [])),
    [pieces],
  );

  const targetOccasion = outfit?.explanation?.context?.occasion ?? "casual";
  const scoringContext = useScoringContext(targetOccasion);

  const live = useMemo(() => {
    if (!outfit || pieces.length === 0 || resolved.length !== pieces.length) return null;
    const candidate: OutfitCandidate = { items: resolved };
    const { breakdown, total } = scoreCandidate(candidate, scoringContext);
    return {
      breakdown,
      total,
      explanation: explainCandidate(candidate, breakdown, scoringContext),
    };
  }, [outfit, pieces.length, resolved, scoringContext]);

  const swapCandidates = useMemo(() => {
    if (!swapRole) return [];
    const current = new Set(resolved.map((piece) => piece.item.id));
    return items.filter(
      (item) =>
        item.status === "available" && item.category === swapRole && !current.has(item.id),
    );
  }, [swapRole, resolved, items]);

  if (outfitQuery.isLoading) {
    return (
      <Screen bottomSpace="safe-area">
        <View className="gap-4 pt-4">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </View>
      </Screen>
    );
  }

  if (!outfit) {
    return (
      <Screen bottomSpace="safe-area">
        <EmptyState
          title="Outfit not found"
          description="It may have been deleted."
          action={<Button label="Back" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  const lastSignal = feedbackQuery.data[0]?.signal;

  // Allow a genuine second wear, but make an existing one obvious.
  const wornTodayCount = (historyQuery.data ?? []).filter(
    (entry) => entry.outfitId === outfit.id && entry.wornDate === todayLocal(),
  ).length;

  const sendFeedback = (signal: FeedbackSignal) => {
    recordFeedback.mutate({
      outfitId: outfit.id,
      signal,
      items: resolved.map((piece) => piece.item),
    });
  };

  const markWorn = () => {
    if (resolved.length === 0) return;
    recordWear.mutate({
      outfitId: outfit.id,
      wornDate: todayLocal(),
      wornAt: nowIso(),
      season: resolveSeason(todayLocal(), seasonPreferences.data),
      occasion: targetOccasion,
      snapshot: snapshotFromItems(resolved.map((piece) => piece.item)),
    });
  };

  const chooseSwap = async (item: ClothingItem) => {
    if (!swapRole) return;

    const refs: OutfitItemRef[] = [];
    for (const piece of pieces) {
      if (piece.role === swapRole) {
        refs.push({ itemId: item.id, role: piece.role });
      } else if (piece.item) {
        refs.push({ itemId: piece.item.id, role: piece.role });
      }
    }

    await replaceItems.mutateAsync({ id: outfit.id, items: refs });
    setSwapRole(null);
  };

  const openRename = () => {
    setNameDraft(outfit.name ?? "");
    setRenaming(true);
  };

  const saveName = () => {
    const trimmed = nameDraft.trim();
    renameOutfit.mutate({ id: outfit.id, name: trimmed.length > 0 ? trimmed : null });
    setRenaming(false);
  };

  const explanation = live?.explanation ?? outfit.explanation?.factors ?? [];

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
          >
            <ChevronLeft size={24} color={colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={outfit.isFavorite ? "Remove from favourites" : "Add to favourites"}
            accessibilityState={{ selected: outfit.isFavorite }}
            onPress={() => setFavorite.mutate({ id: outfit.id, isFavorite: !outfit.isFavorite })}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
          >
            <Heart
              size={22}
              color={outfit.isFavorite ? colors.primary : colors.mutedForeground}
              fill={outfit.isFavorite ? colors.primary : "transparent"}
            />
          </Pressable>
        </View>

        <View className="gap-2">
          <Text variant="caption">OUTFIT</Text>
          <View className="flex-row items-center gap-2">
            <Text variant="title" className="flex-1">
              {outfit.name ?? "Recommended outfit"}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Rename outfit"
              onPress={openRename}
              className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
            >
              <Pencil size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>
          {live ? (
            <Text className="text-muted-foreground">
              {Math.round(live.total * 100)}% match for {targetOccasion}
              {live.breakdown.recentWearMultiplier < 1 ? " · recently worn" : ""}
            </Text>
          ) : null}
        </View>

        {live ? <ScoreBar value={live.total} /> : null}

        <View className="gap-3">
          {pieces.map((piece, index) => (
            <OutfitPieceRow
              key={`${piece.role}-${index}`}
              role={piece.role}
              item={piece.item}
              onSwap={() => setSwapRole(piece.role)}
              swapping={replaceItems.isPending && swapRole === piece.role}
            />
          ))}
        </View>

        <Card className="gap-3">
          <Text variant="subheading">Why this works</Text>
          <ExplanationList factors={explanation} />
        </Card>

        <View className="gap-3">
          <Button
            block
            label={wornTodayCount > 0 ? "Wear again" : "Mark as worn"}
            loading={recordWear.isPending}
            icon={<Check size={18} color={colors.primaryForeground} />}
            onPress={markWorn}
          />
          {wornTodayCount > 0 ? (
            <Text variant="caption" className="text-center">
              Already logged for today
              {wornTodayCount > 1 ? ` (${wornTodayCount}×)` : ""}.
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <Button
              className="flex-1"
              variant={lastSignal === "like" ? "primary" : "outline"}
              size="sm"
              label="Like"
              disabled={recordFeedback.isPending}
              icon={
                <ThumbsUp
                  size={16}
                  color={lastSignal === "like" ? colors.primaryForeground : colors.foreground}
                />
              }
              onPress={() => sendFeedback("like")}
            />
            <Button
              className="flex-1"
              variant={lastSignal === "dislike" ? "destructive" : "outline"}
              size="sm"
              label="Dislike"
              disabled={recordFeedback.isPending}
              icon={
                <ThumbsDown
                  size={16}
                  color={lastSignal === "dislike" ? colors.primaryForeground : colors.foreground}
                />
              }
              onPress={() => sendFeedback("dislike")}
            />
          </View>
        </View>
      </View>

      <Sheet
        visible={swapRole !== null}
        onClose={() => setSwapRole(null)}
        title={swapRole ? `Swap ${CATEGORY_LABELS[swapRole]}` : "Swap"}
      >
        {swapCandidates.length === 0 ? (
          <Text className="text-muted-foreground">
            No other options for this role yet.
          </Text>
        ) : (
          <View className="gap-2">
            {swapCandidates.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => void chooseSwap(item)}
                className="flex-row items-center gap-3 rounded-md border border-border bg-card p-3 active:opacity-80"
              >
                <PieceThumbnail item={item} size={44} />
                <View className="flex-1 gap-0.5">
                  <Text variant="label" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <ColorSwatch color={item.primaryColor} size={10} />
                    <Text variant="caption">{COLOR_BY_ID[item.primaryColor].label}</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Sheet>

      <Sheet visible={renaming} onClose={() => setRenaming(false)} title="Rename outfit">
        <View className="gap-4">
          <Input
            value={nameDraft}
            onChangeText={setNameDraft}
            placeholder="Outfit name"
            maxLength={80}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={saveName}
          />
          <Button block label="Save name" loading={renameOutfit.isPending} onPress={saveName} />
        </View>
      </Sheet>
    </Screen>
  );
}
