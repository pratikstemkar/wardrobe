import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Camera, ImagePlus, ScanLine } from "lucide-react-native";

import { COLOR_BY_ID, type ColorId } from "@/core/color/palette";
import type { ClothingCategory } from "@/core/types/enums";
import { CATEGORY_OPTIONS } from "@/core/types/labels";
import { useCreateShoppingItem } from "@/data/hooks";
import { useImagePicker, type PickedImage } from "@/features/add/use-image-picker";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";
import { formatMoney } from "@/features/shopping/format";
import { useInStoreVerdict } from "@/features/shopping/use-in-store-verdict";
import { detectColorsFromUri } from "@/files/expo-color-detect";
import type { DetectedColor } from "@/files/imaging";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  ColorPicker,
  ColorSwatch,
  DetailHeader,
  Field,
  Input,
  OptionChips,
  Screen,
  SegmentedControl,
  Text,
} from "@/ui";

type Mode = "photo" | "manual";

/** Singular noun per category, for generated names like "White top". */
const SINGULAR: Record<ClothingCategory, string> = {
  top: "top",
  bottom: "bottom",
  one_piece: "one-piece",
  outerwear: "outerwear",
  footwear: "footwear",
  accessory: "accessory",
};

export default function InStoreScreen() {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const picker = useImagePicker();
  const createItem = useCreateShoppingItem();

  const [mode, setMode] = useState<Mode>("photo");
  const [category, setCategory] = useState<ClothingCategory | null>(null);
  const [colors, setColors] = useState<ColorId[]>([]);
  const [detected, setDetected] = useState<DetectedColor[]>([]);
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [price, setPrice] = useState("");

  const draft = useMemo(
    () => (category && colors.length > 0 ? { category, colors } : null),
    [category, colors],
  );

  const { verdict, previews } = useInStoreVerdict(draft);

  const runDetection = async (image: PickedImage) => {
    setDetecting(true);
    setDetectError(null);
    try {
      const found = await detectColorsFromUri(image.uri, {
        width: image.width,
        height: image.height,
      });
      setDetected(found);
      if (found.length > 0) setColors(found.map((entry) => entry.color));
      else setDetectError("Couldn't pick out a colour — choose it manually below.");
    } catch {
      setDetectError("Couldn't analyse this photo — choose the colour manually below.");
    } finally {
      setDetecting(false);
    }
  };

  const pick = async (source: "camera" | "library") => {
    const image =
      source === "camera" ? await picker.pickFromCamera() : await picker.pickFromLibrary();
    if (!image) return;
    setPicked(image);
    await runDetection(image);
  };

  const addToList = () => {
    if (!category || colors.length === 0) return;
    const colorLabel = COLOR_BY_ID[colors[0]].label;
    createItem.mutate({
      name: `${colorLabel} ${SINGULAR[category]}`,
      category,
      colors,
      priority: "medium",
      source: "manual",
      priceEstimate: Number.isFinite(Number.parseFloat(price)) ? Number.parseFloat(price) : null,
    });
    router.back();
  };

  const parsedPrice = Number.parseFloat(price.replace(/[^0-9.]/g, ""));
  const perOutfit =
    previews.length > 0 && Number.isFinite(parsedPrice) && parsedPrice > 0
      ? parsedPrice / previews.length
      : null;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <DetailHeader
          title="Shop in store"
          subtitle="Check a piece against your wardrobe"
          onBack={() => router.back()}
        />

        <SegmentedControl
          options={[
            { value: "photo" as const, label: "Photo" },
            { value: "manual" as const, label: "Manual" },
          ]}
          value={mode}
          onChange={setMode}
        />

        {mode === "photo" ? (
          <Card className="gap-4">
            <Text variant="label">1. Snap the garment</Text>
            {picked ? (
              <View className="overflow-hidden rounded-md border border-border bg-muted">
                <Image
                  source={picked.uri}
                  style={{ width: "100%", aspectRatio: 1 }}
                  contentFit="cover"
                />
              </View>
            ) : null}
            <View className="flex-row gap-2">
              <Button
                className="flex-1"
                variant="outline"
                size="sm"
                label="Take a photo"
                loading={picker.picking || detecting}
                icon={<Camera size={16} color={themeColors.foreground} />}
                onPress={() => void pick("camera")}
              />
              <Button
                className="flex-1"
                variant="outline"
                size="sm"
                label="From library"
                disabled={picker.picking || detecting}
                icon={<ImagePlus size={16} color={themeColors.foreground} />}
                onPress={() => void pick("library")}
              />
            </View>
            {detectError ? (
              <Text variant="caption" className="text-destructive">
                {detectError}
              </Text>
            ) : null}
            {detected.length > 0 ? (
              <View className="flex-row flex-wrap gap-3">
                {detected.map((entry) => (
                  <View key={entry.color} className="flex-row items-center gap-1.5">
                    <ColorSwatch color={entry.color} size={14} />
                    <Text variant="caption">
                      {COLOR_BY_ID[entry.color].label} · {Math.round(entry.coverage * 100)}%
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}

        <Field label="Category">
          <OptionChips
            options={CATEGORY_OPTIONS}
            value={category ? [category] : []}
            single
            onChange={(next) => setCategory(next[0] ?? null)}
          />
        </Field>

        <Field label="Colours" hint="Detected or picked — tap to change.">
          <ColorPicker value={colors} multiple max={4} onChange={setColors} />
        </Field>

        {!draft ? (
          <Card className="gap-1">
            <View className="flex-row items-center gap-2">
              <ScanLine size={16} color={themeColors.primary} />
              <Text variant="label">How it will be judged</Text>
            </View>
            <Text className="text-muted-foreground">
              Pick a category and at least one colour to see how the piece fits what you already
              own.
            </Text>
          </Card>
        ) : verdict ? (
          <Card className="gap-4">
            <View className="gap-1">
              <Text variant="caption">VERDICT</Text>
              <Text variant="heading">
                {Math.round(verdict.versatility * 100)}% versatile
              </Text>
              <Text className="text-muted-foreground">
                Coordinates with {verdict.matches.length} of the other pieces you own.
              </Text>
            </View>

            {verdict.flags.length > 0 ? (
              <View className="gap-1">
                {verdict.flags.map((flag) => (
                  <Text key={flag} variant="caption" className="text-destructive">
                    {flag}
                  </Text>
                ))}
              </View>
            ) : null}

            {verdict.matches.length > 0 ? (
              <View className="gap-2">
                <Text variant="label">Pairs with</Text>
                <View className="flex-row flex-wrap gap-2">
                  {verdict.matches.slice(0, 10).map((item) => (
                    <PieceThumbnail key={item.id} item={item} size={44} />
                  ))}
                </View>
              </View>
            ) : null}

            {previews.length > 0 ? (
              <View className="gap-3">
                <Text variant="label">Outfits it unlocks</Text>
                {previews.map((preview) => (
                  <View key={preview.outfit.items.map((p) => p.item.id).join("+")} className="gap-1.5">
                    <View className="flex-row flex-wrap gap-2">
                      {preview.outfit.items.map((piece) => (
                        <PieceThumbnail
                          key={piece.item.id}
                          item={piece.item}
                          size={40}
                        />
                      ))}
                    </View>
                    <Text variant="caption">{Math.round(preview.score * 100)}% match</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {verdict.duplicates.length > 0 ? (
              <View className="gap-1">
                <Text variant="label">Already own</Text>
                <Text className="text-muted-foreground">
                  {verdict.duplicates.map((item) => item.name).join(", ")}
                </Text>
              </View>
            ) : null}

            <Field label="Price (optional)">
              <Input
                value={price}
                onChangeText={setPrice}
                placeholder="0.00"
                keyboardType="decimal-pad"
                maxLength={12}
              />
            </Field>

            {perOutfit != null ? (
              <Text variant="caption">
                About {formatMoney(perOutfit)} per new outfit ({previews.length} unlocked).
              </Text>
            ) : null}

            <Button block label="Add to list" loading={createItem.isPending} onPress={addToList} />
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
