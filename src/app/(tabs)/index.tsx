import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { RefreshCw, Shirt, Sparkles } from "lucide-react-native";

import { OCCASION_OPTIONS } from "@/core/types/labels";
import { useItemCounts, useItems, useOutfits, useRecentHistory } from "@/data/hooks";
import { outfitSignature } from "@/features/outfit/outfit-utils";
import { TodayOutfitCard } from "@/features/today/outfit-card";
import { SavedOutfitsSection } from "@/features/today/saved-outfits";
import { useRecommendations } from "@/features/today/use-recommendations";
import { useTodayActions } from "@/features/today/use-today-actions";
import { todayLocal } from "@/lib/dates";
import { useTheme } from "@/theme";
import { Button, EmptyState, OptionChips, Screen, ScreenHeader, Skeleton, Text } from "@/ui";

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const { recommendations, isLoading, regenerating, occasion, setOccasion, regenerate } =
    useRecommendations();
  const countsQuery = useItemCounts();
  const outfitsQuery = useOutfits({ source: "recommended" });
  const savedOutfitsQuery = useOutfits();
  const itemsQuery = useItems();
  const historyQuery = useRecentHistory(20);
  const actions = useTodayActions();

  const today = todayLocal();

  /** Signature → saved outfit id, so a card knows it has already been persisted. */
  const savedBySignature = useMemo(() => {
    const map = new Map<string, string>();
    for (const outfit of outfitsQuery.data ?? []) {
      map.set(
        outfitSignature(outfit.items.map((item) => item.itemId)),
        outfit.id,
      );
    }
    return map;
  }, [outfitsQuery.data]);

  const wornTodaySignatures = useMemo(() => {
    const signatures = new Set<string>();
    for (const entry of historyQuery.data ?? []) {
      if (entry.wornDate === today) {
        signatures.add(outfitSignature(entry.snapshot.map((snapshot) => snapshot.id)));
      }
    }
    return signatures;
  }, [historyQuery.data, today]);

  const counts = countsQuery.data;
  const totalItems = counts ? counts.available + counts.laundry + counts.archived : 0;
  const loading = countsQuery.isLoading || isLoading;

  const savedOutfits = savedOutfitsQuery.data ?? [];
  const itemsById = useMemo(
    () => new Map((itemsQuery.data ?? []).map((item) => [item.id, item] as const)),
    [itemsQuery.data],
  );

  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <Screen>
      <View className="gap-5 pt-4">
        <ScreenHeader caption="TODAY" title="Your looks" description={dateLabel} />

        <View className="gap-2">
          <Text variant="label">Occasion</Text>
          <OptionChips
            options={OCCASION_OPTIONS}
            value={[occasion]}
            single
            onChange={(next) => {
              const value = next[0];
              if (value !== undefined) setOccasion(value);
            }}
          />
        </View>

        {loading ? (
          <View className="gap-4">
            <Skeleton className="h-56 w-full rounded-lg" />
            <Skeleton className="h-56 w-full rounded-lg" />
          </View>
        ) : totalItems === 0 ? (
          <EmptyState
            icon={<Sparkles size={26} color={colors.primary} />}
            title="Build your wardrobe first"
            description="Add a handful of pieces and you'll get three outfit ideas every day."
            action={<Button label="Add clothing" onPress={() => router.push("/add")} />}
          />
        ) : (
          <>
            <Button
              variant="outline"
              block
              label="Regenerate"
              loading={regenerating}
              icon={<RefreshCw size={18} color={colors.foreground} />}
              onPress={regenerate}
            />

            <Button
              variant="outline"
              block
              label="Build your own"
              icon={<Shirt size={18} color={colors.foreground} />}
              onPress={() => router.push("/outfit/builder")}
            />

            {actions.error ? (
              <Text className="text-destructive">{actions.error}</Text>
            ) : null}

            <View className="gap-3">
              <Text variant="label" className="text-muted-foreground">
                Generated for you
              </Text>

              {recommendations.length === 0 ? (
                <EmptyState
                  icon={<Shirt size={26} color={colors.primary} />}
                  title="Not enough to build an outfit yet"
                  description="An outfit needs footwear plus a top and bottom — or a one-piece."
                  action={
                    <View className="gap-2">
                      <Button
                        variant="outline"
                        label="Open wardrobe"
                        onPress={() => router.push("/wardrobe")}
                      />
                      <Button
                        variant="ghost"
                        label="Build your own"
                        onPress={() => router.push("/outfit/builder")}
                      />
                    </View>
                  }
                />
              ) : (
                <View className="gap-4">
                  {recommendations.map((recommendation, index) => {
                    const signature = actions.signatureOf(recommendation);
                    return (
                      <TodayOutfitCard
                        key={signature}
                        index={index}
                        recommendation={recommendation}
                        saved={savedBySignature.has(signature)}
                        wornToday={wornTodaySignatures.has(signature)}
                        pending={actions.pendingKey === signature}
                        onOpen={() => {
                          void (async () => {
                            const existingId = savedBySignature.get(signature);
                            if (existingId) {
                              router.push({ pathname: "/outfit/[id]", params: { id: existingId } });
                              return;
                            }
                            const persisted = await actions.saveRecommendation(
                              recommendation,
                              occasion,
                            );
                            if (persisted) {
                              router.push({
                                pathname: "/outfit/[id]",
                                params: { id: persisted.id },
                              });
                            }
                          })();
                        }}
                        onSave={() => void actions.saveRecommendation(recommendation, occasion)}
                        onWear={() => void actions.wearRecommendation(recommendation, occasion)}
                      />
                    );
                  })}
                </View>
              )}
            </View>

            {savedOutfits.length > 0 ? (
              <SavedOutfitsSection
                outfits={savedOutfits}
                itemsById={itemsById}
                onOpen={(id) => router.push({ pathname: "/outfit/[id]", params: { id } })}
                onViewAll={() => router.push("/outfits")}
              />
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
