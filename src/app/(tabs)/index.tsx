import { View } from "react-native";
import { useRouter } from "expo-router";
import { Sparkles } from "lucide-react-native";

import { useTheme } from "@/theme";
import { Button, Card, EmptyState, Screen, Skeleton, Text } from "@/ui";

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <View className="gap-1">
          <Text variant="caption">TODAY</Text>
          <Text variant="display">Your looks</Text>
          <Text className="text-muted-foreground">
            Three outfits composed from pieces you own.
          </Text>
        </View>

        <Card className="gap-3">
          <Text variant="subheading">Recommendations arrive in Phase 5</Text>
          <Text className="text-muted-foreground">
            This card previews the layout each outfit will use.
          </Text>
          <View className="gap-3">
            <Skeleton className="h-40 w-full rounded-lg" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </View>
        </Card>

        <EmptyState
          icon={<Sparkles size={26} color={colors.primary} />}
          title="Build your wardrobe first"
          description="Add a handful of pieces and you'll get three outfit ideas every day."
          action={<Button label="Add clothing" onPress={() => router.push("/add")} />}
        />
      </View>
    </Screen>
  );
}
