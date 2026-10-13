import { View } from "react-native";
import { Settings as SettingsIcon, SlidersHorizontal } from "lucide-react-native";

import { appVersionLabel } from "@/lib/app-version";
import { useTheme } from "@/theme";
import { Card, ListItem, Screen, Text, ThemeSwitcher } from "@/ui";

export default function ProfileScreen() {
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-5 pt-4">
        <View className="gap-1">
          <Text variant="caption">PROFILE</Text>
          <Text variant="display">Preferences</Text>
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Appearance
          </Text>
          <ThemeSwitcher />
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Personalisation
          </Text>
          <ListItem
            label="Style preferences"
            description="Preferred colours, occasions and patterns"
            icon={<SlidersHorizontal size={20} color={colors.mutedForeground} />}
            chevron
            disabled
          />
          <ListItem
            label="Settings"
            description="Backup, restore and data management"
            icon={<SettingsIcon size={20} color={colors.mutedForeground} />}
            chevron
            disabled
          />
        </View>

        <Card className="gap-1">
          <Text variant="label">Offline by design</Text>
          <Text className="text-muted-foreground">
            Your wardrobe never leaves this device. No account, no cloud, no
            tracking.
          </Text>
        </Card>

        <Text variant="caption" className="text-center">
          Wardrobe {appVersionLabel()}
        </Text>
      </View>
    </Screen>
  );
}
