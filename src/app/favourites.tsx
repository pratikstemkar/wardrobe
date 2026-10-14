import { View } from "react-native";
import { useRouter } from "expo-router";
import { Heart } from "lucide-react-native";

import { useItems, useOutfits } from "@/data/hooks";
import { OutfitList } from "@/features/outfit/outfit-list";
import { useTheme } from "@/theme";
import { Button, DetailHeader, EmptyState, Screen, Skeleton } from "@/ui";

export default function FavouritesScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const outfitsQuery = useOutfits({ favoriteOnly: true });
  const itemsQuery = useItems();

  const outfits = outfitsQuery.data ?? [];
  const loading = outfitsQuery.isLoading || itemsQuery.isLoading;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-4 pt-2">
        <DetailHeader
          title="Favourites"
          subtitle={`${outfits.length} ${outfits.length === 1 ? "outfit" : "outfits"}`}
          onBack={() => router.back()}
        />

        {loading ? (
          <View className="gap-3">
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </View>
        ) : (
          <OutfitList
            outfits={outfits}
            items={itemsQuery.data ?? []}
            empty={
              <EmptyState
                icon={<Heart size={26} color={colors.primary} />}
                title="No favourites yet"
                description="Open an outfit and tap the heart to keep it here."
                action={
                  <Button
                    variant="outline"
                    label="Build an outfit"
                    onPress={() => router.push("/outfit/builder")}
                  />
                }
              />
            }
          />
        )}
      </View>
    </Screen>
  );
}
