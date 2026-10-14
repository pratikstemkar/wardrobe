import { View } from "react-native";
import { useRouter } from "expo-router";
import { Shirt } from "lucide-react-native";

import { useItems, useOutfits } from "@/data/hooks";
import { OutfitList } from "@/features/outfit/outfit-list";
import { useTheme } from "@/theme";
import { Button, DetailHeader, EmptyState, Screen, Skeleton } from "@/ui";

export default function OutfitsScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const outfitsQuery = useOutfits();
  const itemsQuery = useItems();

  const outfits = outfitsQuery.data ?? [];
  const loading = outfitsQuery.isLoading || itemsQuery.isLoading;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-4 pt-2">
        <DetailHeader
          title="My outfits"
          subtitle={`${outfits.length} saved`}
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
                icon={<Shirt size={26} color={colors.primary} />}
                title="No saved outfits yet"
                description="Save a suggestion from Today, or build one yourself."
                action={
                  <Button label="Build an outfit" onPress={() => router.push("/outfit/builder")} />
                }
              />
            }
          />
        )}
      </View>
    </Screen>
  );
}
