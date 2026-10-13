import type { ReactNode } from "react";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import {
  Archive,
  Camera,
  ChevronLeft,
  Heart,
  ImagePlus,
  Pencil,
  RotateCcw,
  Trash2,
  WashingMachine,
} from "lucide-react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import {
  FIT_LABELS,
  OCCASION_LABELS,
  PATTERN_LABELS,
  SEASON_LABELS,
  STATUS_LABELS,
  categoryLabel,
  formalityLabel,
} from "@/core/types/labels";
import {
  useDeleteItem,
  useItem,
  useItemOutfitUsage,
  useItemWearStats,
  useSetItemFavorite,
  useSetItemStatus,
  useUpdateItem,
} from "@/data/hooks";
import { imageSourceUri } from "@/files/image-uri";
import type { ImageFormat } from "@/files/image-paths";
import { useImagePicker, type PickedImage } from "@/features/add/use-image-picker";
import { ImageEditor } from "@/features/image-editor/image-editor";
import { ItemForm } from "@/features/item/item-form";
import { toItemFormValues, toItemInput, type ItemFormValues } from "@/features/item/item-form-schema";
import { useReplaceItemImage } from "@/features/item/use-save-item";
import { parseLocalDate } from "@/lib/dates";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  ColorSwatch,
  Dialog,
  EmptyState,
  Screen,
  Skeleton,
  Text,
} from "@/ui";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-start justify-between gap-6 py-2">
      <Text variant="caption">{label}</Text>
      <View className="flex-1 flex-row flex-wrap items-center justify-end gap-2">{children}</View>
    </View>
  );
}

export default function ItemDetailsScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const itemId = params.id ?? "";
  const router = useRouter();
  const { colors } = useTheme();

  const itemQuery = useItem(itemId);
  const usageQuery = useItemOutfitUsage(itemId);
  const wearStatsQuery = useItemWearStats(itemId);
  const setStatus = useSetItemStatus();
  const setFavorite = useSetItemFavorite();
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const picker = useImagePicker();
  const { replace, replacing } = useReplaceItemImage();

  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pendingPick, setPendingPick] = useState<PickedImage | null>(null);

  const item = itemQuery.data;

  if (itemQuery.isLoading) {
    return (
      <Screen bottomSpace="safe-area">
        <View className="gap-4 pt-4">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </View>
      </Screen>
    );
  }

  if (!item) {
    return (
      <Screen bottomSpace="safe-area">
        <EmptyState
          title="Item not found"
          description="It may have been deleted."
          action={<Button label="Back" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  const usage = usageQuery.data ?? 0;
  const wears = wearStatsQuery.data;
  const lastWornLabel = wears?.lastWornDate
    ? parseLocalDate(wears.lastWornDate).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  const uri = imageSourceUri(item.imagePath);

  const handleUpdate = async (values: ItemFormValues) => {
    await updateItem.mutateAsync({
      id: item.id,
      patch: toItemInput(values, {
        imagePath: item.imagePath,
        thumbnailPath: item.thumbnailPath,
      }),
    });
    setEditing(false);
  };

  const handleChangePhoto = async (source: "camera" | "library") => {
    const picked =
      source === "camera" ? await picker.pickFromCamera() : await picker.pickFromLibrary();
    if (picked) setPendingPick(picked);
  };

  const applyReplacement = async (uri: string, format: ImageFormat) => {
    await replace(item, uri, format);
    setPendingPick(null);
  };

  const handleDelete = async () => {
    await deleteItem.mutateAsync(item.id);
    router.back();
  };

  if (pendingPick) {
    return (
      <ImageEditor
        source={pendingPick}
        onDiscard={() => setPendingPick(null)}
        onSkip={() => void applyReplacement(pendingPick.uri, "jpg")}
        onDone={(edited) => void applyReplacement(edited.uri, edited.format)}
      />
    );
  }

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
          >
            <ChevronLeft size={24} color={colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.isFavorite ? "Remove from favourites" : "Add to favourites"}
            accessibilityState={{ selected: item.isFavorite }}
            onPress={() => setFavorite.mutate({ id: item.id, isFavorite: !item.isFavorite })}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
          >
            <Heart
              size={22}
              color={item.isFavorite ? colors.primary : colors.mutedForeground}
              fill={item.isFavorite ? colors.primary : "transparent"}
            />
          </Pressable>
        </View>

        <View className="overflow-hidden rounded-lg border border-border bg-muted">
          {uri ? (
            <Image source={uri} style={{ width: "100%", aspectRatio: 1 }} contentFit="cover" />
          ) : (
            <View style={{ width: "100%", aspectRatio: 1 }} />
          )}
        </View>

        <View className="gap-1">
          <Text variant="title">{item.name}</Text>
          <View className="flex-row items-center gap-2">
            <ColorSwatch color={item.primaryColor} size={14} />
            <Text className="text-muted-foreground">
              {categoryLabel(item.category)}
              {item.subcategory ? ` · ${item.subcategory}` : ""}
            </Text>
          </View>
        </View>

        {editing ? (
          <View className="gap-3">
            <Button
              variant="outline"
              block
              label="Replace photo (camera)"
              loading={replacing}
              icon={<Camera size={18} color={colors.foreground} />}
              onPress={() => handleChangePhoto("camera")}
            />
            <Button
              variant="outline"
              block
              label="Replace photo (library)"
              disabled={replacing}
              icon={<ImagePlus size={18} color={colors.foreground} />}
              onPress={() => handleChangePhoto("library")}
            />
            <ItemForm
              defaultValues={toItemFormValues(item)}
              submitLabel="Save changes"
              submitting={updateItem.isPending}
              onSubmit={handleUpdate}
              onCancel={() => setEditing(false)}
            />
          </View>
        ) : (
          <>
            <Card>
              <Detail label="Colour">
                <ColorSwatch color={item.primaryColor} size={14} />
                <Text>{COLOR_BY_ID[item.primaryColor].label}</Text>
                {item.secondaryColors.map((color) => (
                  <ColorSwatch key={color} color={color} size={14} />
                ))}
              </Detail>
              <Detail label="Pattern">
                <Text>{PATTERN_LABELS[item.pattern]}</Text>
              </Detail>
              <Detail label="Formality">
                <Text>{formalityLabel(item.formality)}</Text>
              </Detail>
              <Detail label="Seasons">
                <Text>{item.seasons.map((season) => SEASON_LABELS[season]).join(", ")}</Text>
              </Detail>
              <Detail label="Occasions">
                <Text>
                  {item.occasions.length > 0
                    ? item.occasions.map((occasion) => OCCASION_LABELS[occasion]).join(", ")
                    : "Any"}
                </Text>
              </Detail>
              <Detail label="Fit">
                <Text>{item.fit ? FIT_LABELS[item.fit] : "Not set"}</Text>
              </Detail>
              <Detail label="Material">
                <Text>{item.material ?? "—"}</Text>
              </Detail>
              <Detail label="Status">
                <Text>{STATUS_LABELS[item.status]}</Text>
              </Detail>
              <Detail label="Worn">
                <Text>
                  {wears && wears.count > 0
                    ? `${wears.count} ${wears.count === 1 ? "time" : "times"}${
                        lastWornLabel ? ` · last ${lastWornLabel}` : ""
                      }`
                    : "Not yet"}
                </Text>
              </Detail>
            </Card>

            <View className="gap-3">
              <Button
                variant="secondary"
                block
                label={item.status === "laundry" ? "Move back to wardrobe" : "Mark as in laundry"}
                icon={<WashingMachine size={18} color={colors.foreground} />}
                onPress={() =>
                  setStatus.mutate({
                    id: item.id,
                    status: item.status === "laundry" ? "available" : "laundry",
                  })
                }
              />
              <Button
                variant="secondary"
                block
                label={item.status === "archived" ? "Restore to wardrobe" : "Archive"}
                icon={
                  item.status === "archived" ? (
                    <RotateCcw size={18} color={colors.foreground} />
                  ) : (
                    <Archive size={18} color={colors.foreground} />
                  )
                }
                onPress={() =>
                  setStatus.mutate({
                    id: item.id,
                    status: item.status === "archived" ? "available" : "archived",
                  })
                }
              />
              <Button
                variant="outline"
                block
                label="Edit details"
                icon={<Pencil size={18} color={colors.foreground} />}
                onPress={() => setEditing(true)}
              />
              <Button
                variant="ghost"
                block
                label="Delete item"
                icon={<Trash2 size={18} color={colors.destructive} />}
                onPress={() => setConfirmingDelete(true)}
              />
            </View>
          </>
        )}
      </View>

      <Dialog
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title="Delete this item?"
        description={
          usage > 0
            ? `This piece is part of ${usage} saved ${usage === 1 ? "outfit" : "outfits"}. They keep their history but lose this item. Its photos are removed from your device.`
            : "Its photos are removed from your device. This cannot be undone."
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          void handleDelete();
        }}
      />
    </Screen>
  );
}
