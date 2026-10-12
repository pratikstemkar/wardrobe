import { View } from "react-native";
import { History as HistoryIcon } from "lucide-react-native";

import { useTheme } from "@/theme";
import { EmptyState, Screen, Text } from "@/ui";

export default function HistoryScreen() {
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <View className="gap-1">
          <Text variant="caption">HISTORY</Text>
          <Text variant="display">Outfits worn</Text>
          <Text className="text-muted-foreground">
            A log of what you actually wore, so recommendations can avoid repeats.
          </Text>
        </View>

        <EmptyState
          icon={<HistoryIcon size={26} color={colors.primary} />}
          title="No outfits worn yet"
          description="Mark an outfit as worn and it will appear here."
        />
      </View>
    </Screen>
  );
}
