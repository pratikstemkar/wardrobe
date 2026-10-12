import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Camera, ImagePlus } from "lucide-react-native";

import { useCreateItemWithImage } from "@/features/item/use-save-item";
import { ItemForm } from "@/features/item/item-form";
import type { ItemFormValues } from "@/features/item/item-form-schema";
import { useImagePicker } from "@/features/add/use-image-picker";
import { useTheme } from "@/theme";
import { Button, Card, Screen, Text } from "@/ui";

export default function AddScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const picker = useImagePicker();
  const { save, saving } = useCreateItemWithImage();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const pick = async (source: "camera" | "library") => {
    const uri =
      source === "camera" ? await picker.pickFromCamera() : await picker.pickFromLibrary();
    if (uri) {
      setImageUri(uri);
      setSaveError(null);
    }
  };

  const handleSave = async (values: ItemFormValues) => {
    if (!imageUri) return;
    setSaveError(null);
    try {
      const item = await save(values, imageUri);
      setImageUri(null);
      router.push({ pathname: "/item/[id]", params: { id: item.id } });
    } catch {
      setSaveError("Could not save this item. Please try again.");
    }
  };

  if (!imageUri) {
    return (
      <Screen>
        <View className="gap-4 pt-4">
          <View className="gap-1">
            <Text variant="caption">ADD CLOTHING</Text>
            <Text variant="display">New piece</Text>
            <Text className="text-muted-foreground">
              Capture a photo, then describe the item. Everything stays on your device.
            </Text>
          </View>

          <Card className="gap-4">
            <Button
              block
              label="Take a photo"
              loading={picker.picking}
              icon={<Camera size={18} color={colors.primaryForeground} />}
              onPress={() => pick("camera")}
            />
            <Button
              variant="outline"
              block
              label="Choose from library"
              disabled={picker.picking}
              icon={<ImagePlus size={18} color={colors.foreground} />}
              onPress={() => pick("library")}
            />
            {picker.error ? (
              <Text variant="caption" className="text-destructive">
                {picker.error}
              </Text>
            ) : null}
          </Card>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View className="gap-5 pt-4">
        <View className="gap-1">
          <Text variant="caption">NEW PIECE</Text>
          <Text variant="display">Describe it</Text>
        </View>

        <View className="overflow-hidden rounded-lg border border-border bg-muted">
          <Image
            source={imageUri}
            style={{ width: "100%", aspectRatio: 1 }}
            contentFit="cover"
          />
        </View>

        <Button
          variant="ghost"
          label="Choose a different photo"
          disabled={saving}
          onPress={() => setImageUri(null)}
        />

        {saveError ? <Text className="text-destructive">{saveError}</Text> : null}

        <ItemForm submitLabel="Save to wardrobe" submitting={saving} onSubmit={handleSave} />
      </View>
    </Screen>
  );
}
