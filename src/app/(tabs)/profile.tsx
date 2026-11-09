import { useCallback } from "react";
import { View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Heart,
  History,
  Layers,
  Settings as SettingsIcon,
  Shirt,
  SlidersHorizontal,
} from "lucide-react-native";

import { useProfileStats } from "@/data/hooks";
import { appVersionLabel } from "@/lib/app-version";
import { useTheme } from "@/theme";
import { Card, ListItem, Screen, ScreenHeader, Stat, Text } from "@/ui";

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const stats = useProfileStats();

  // Counts can change from any tab, so refresh whenever Profile comes into focus.
  const refetch = stats.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const data = stats.data;

  return (
    <Screen>
      <View className="gap-5 pt-4">
        <ScreenHeader caption="PROFILE" title="Your wardrobe" />

        <View className="flex-row gap-2">
          <Stat label="Items" value={data?.items ?? "—"} />
          <Stat label="Outfits" value={data?.outfits ?? "—"} />
          <Stat label="Favourites" value={data?.favourites ?? "—"} />
          <Stat label="Worn" value={data?.wears ?? "—"} />
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Personalisation
          </Text>
          <ListItem
            label="Style preferences"
            description="Preferred colours, occasions, patterns and season"
            icon={<SlidersHorizontal size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/preferences")}
          />
          <ListItem
            label="Favourites"
            description="Outfits you've marked to keep"
            icon={<Heart size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/favourites")}
          />
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Outfits
          </Text>
          <ListItem
            label="My outfits"
            description="Every outfit you've saved"
            icon={<Layers size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/outfits")}
          />
          <ListItem
            label="Build an outfit"
            description="Assemble pieces yourself and preview the match score"
            icon={<Shirt size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/outfit/builder")}
          />
          <ListItem
            label="History"
            description="Every outfit you've worn, and when"
            icon={<History size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/history")}
          />
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Data
          </Text>
          <ListItem
            label="Settings"
            description="Appearance, backup, restore and data management"
            icon={<SettingsIcon size={20} color={colors.mutedForeground} />}
            chevron
            onPress={() => router.push("/settings")}
          />
        </View>

        <Card className="gap-1">
          <Text variant="label">Offline by design</Text>
          <Text className="text-muted-foreground">
            Your wardrobe never leaves this device. No account, no cloud, no tracking.
          </Text>
        </Card>

        <Text variant="caption" className="text-center">
          Wardrobe {appVersionLabel()}
        </Text>
      </View>
    </Screen>
  );
}
