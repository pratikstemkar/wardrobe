import { View } from "react-native";
import { useRouter } from "expo-router";
import { Shirt } from "lucide-react-native";

import { useTheme } from "@/theme";
import { Button, EmptyState, Screen, Text } from "@/ui";

export default function WardrobeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <View className="gap-1">
          <Text variant="caption">WARDROBE</Text>
          <Text variant="display">0 items</Text>
          <Text className="text-muted-foreground">
            Photograph each piece once, then organise it by colour, season and
            occasion.
          </Text>
        </View>

        <EmptyState
          icon={<Shirt size={26} color={colors.primary} />}
          title="Nothing here yet"
          description="Your clothing grid will appear once you add your first item."
          action={
            <Button label="Add your first item" onPress={() => router.push("/add")} />
          }
        />
      </View>
    </Screen>
  );
}
