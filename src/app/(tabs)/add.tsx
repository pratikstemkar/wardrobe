import { View } from "react-native";
import { Camera, ImagePlus } from "lucide-react-native";

import { useTheme } from "@/theme";
import { Button, Card, Screen, Text } from "@/ui";

export default function AddScreen() {
  const { colors } = useTheme();

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <View className="gap-1">
          <Text variant="caption">ADD CLOTHING</Text>
          <Text variant="display">New piece</Text>
          <Text className="text-muted-foreground">
            Capture a photo, then describe the item. Everything stays on your
            device.
          </Text>
        </View>

        <Card className="gap-4">
          <Button
            variant="primary"
            block
            disabled
            label="Take a photo"
            icon={<Camera size={18} color={colors.primaryForeground} />}
          />
          <Button
            variant="outline"
            block
            disabled
            label="Choose from library"
            icon={<ImagePlus size={18} color={colors.foreground} />}
          />
          <Text variant="caption">
            Camera capture and attribute entry arrive in Phase 3.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}
