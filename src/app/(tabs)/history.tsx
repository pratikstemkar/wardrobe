import { View } from "react-native";
import { History as HistoryIcon } from "lucide-react-native";

import { useTheme } from "@/theme";
import { EmptyState, Screen, ScreenHeader } from "@/ui";

export default function HistoryScreen() {
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <ScreenHeader
          caption="HISTORY"
          title="Outfits worn"
          description="A log of what you actually wore, so recommendations can avoid repeats."
        />

        <EmptyState
          icon={<HistoryIcon size={26} color={colors.primary} />}
          title="No outfits worn yet"
          description="Mark an outfit as worn and it will appear here."
        />
      </View>
    </Screen>
  );
}
