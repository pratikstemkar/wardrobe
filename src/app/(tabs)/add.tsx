import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Camera, ImagePlus } from "lucide-react-native";

import { useCreateItemWithImage } from "@/features/item/use-save-item";
import { ItemForm } from "@/features/item/item-form";
import type { ItemFormValues } from "@/features/item/item-form-schema";
import { useImagePicker, type PickedImage } from "@/features/add/use-image-picker";
import { ImageEditor } from "@/features/image-editor/image-editor";
import type { EditedImage } from "@/features/image-editor/use-image-editor";
import type { ImageFormat } from "@/files/image-paths";
import { useTheme } from "@/theme";
import { Button, Card, Screen, ScreenHeader, Text, useHideTabBar } from "@/ui";

export default function AddScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const picker = useImagePicker();
  const { save, saving } = useCreateItemWithImage();

  const [pendingPick, setPendingPick] = useState<PickedImage | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageFormat, setImageFormat] = useState<ImageFormat>("jpg");
  const [saveError, setSaveError] = useState<string | null>(null);

  // The editor has its own bottom controls — get the floating bar out of the way.
  useHideTabBar(pendingPick !== null);

  const pick = async (source: "camera" | "library") => {
    const picked =
      source === "camera" ? await picker.pickFromCamera() : await picker.pickFromLibrary();
    if (picked) {
      setPendingPick(picked);
      setSaveError(null);
    }
  };

  const handleSave = async (values: ItemFormValues) => {
    if (!imageUri) return;
    setSaveError(null);
    try {
      const item = await save(values, imageUri, imageFormat);
      setImageUri(null);
      setImageFormat("jpg");
      router.push({ pathname: "/item/[id]", params: { id: item.id } });
    } catch {
      setSaveError("Could not save this item. Please try again.");
    }
  };

  if (pendingPick) {
    return (
      <ImageEditor
        source={pendingPick}
        onDiscard={() => setPendingPick(null)}
        onSkip={() => {
          setImageUri(pendingPick.uri);
          setImageFormat("jpg");
          setPendingPick(null);
        }}
        onDone={(edited: EditedImage) => {
          setImageUri(edited.uri);
          setImageFormat(edited.format);
          setPendingPick(null);
        }}
      />
    );
  }

  if (!imageUri) {
    return (
      <Screen>
        <View className="gap-4 pt-4">
          <ScreenHeader
            caption="ADD CLOTHING"
            title="New piece"
            description="Capture a photo, then describe the item. Everything stays on your device."
          />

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
        <View className="flex-row items-center justify-between">
          <View className="gap-1">
            <Text variant="caption">NEW PIECE</Text>
            <Text variant="display">Describe it</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Discard photo"
            disabled={saving}
            onPress={() => {
              setImageUri(null);
              setImageFormat("jpg");
              setSaveError(null);
            }}
            className="px-2 py-1 active:opacity-70"
          >
            <Text variant="label" className="text-destructive">
              Discard
            </Text>
          </Pressable>
        </View>

        <View className="overflow-hidden rounded-lg border border-border bg-muted">
          <Image
            source={imageUri}
            style={{ width: "100%", aspectRatio: 1 }}
            contentFit="cover"
          />
        </View>

        <Button
          variant="outline"
          block
          label="Choose a different photo"
          disabled={saving}
          onPress={() => {
            setImageUri(null);
            setImageFormat("jpg");
          }}
        />

        {saveError ? <Text className="text-destructive">{saveError}</Text> : null}

        <ItemForm submitLabel="Save to wardrobe" submitting={saving} onSubmit={handleSave} />
      </View>
    </Screen>
  );
}
