import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  useCreateShoppingItem,
  useDeleteShoppingItem,
  useShoppingItem,
  useUpdateShoppingItem,
} from "@/data/hooks";
import { ShoppingForm, type ShoppingFormValues } from "@/features/shopping/shopping-form";
import { Button, DetailHeader, Dialog, EmptyState, Screen, Skeleton, Text } from "@/ui";

export default function ShoppingItemScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id;
  const router = useRouter();

  const query = useShoppingItem(id ?? "");
  const createItem = useCreateShoppingItem();
  const updateItem = useUpdateShoppingItem();
  const deleteItem = useDeleteShoppingItem();

  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const editing = Boolean(id);
  const existing = query.data;

  const submit = (values: ShoppingFormValues) => {
    if (editing && existing) {
      updateItem.mutate({ id: existing.id, patch: values });
      router.back();
      return;
    }
    createItem.mutate(values);
    router.back();
  };

  if (editing && query.isLoading) {
    return (
      <Screen bottomSpace="safe-area">
        <View className="gap-4 pt-2">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </View>
      </Screen>
    );
  }

  if (editing && !existing) {
    return (
      <Screen bottomSpace="safe-area">
        <EmptyState
          title="Item not found"
          description="It may have been removed from your list."
          action={<Button label="Back" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <DetailHeader
          title={editing ? "Edit item" : "Add item"}
          subtitle={editing ? undefined : "Something you're planning to buy"}
          onBack={() => router.back()}
        />

        <ShoppingForm
          initialValues={
            existing
              ? {
                  name: existing.name,
                  category: existing.category,
                  colors: existing.colors,
                  priority: existing.priority,
                  priceEstimate: existing.priceEstimate,
                  seasons: existing.seasons,
                  occasions: existing.occasions,
                  notes: existing.notes,
                }
              : undefined
          }
          submitLabel={editing ? "Save changes" : "Add to list"}
          submitting={createItem.isPending || updateItem.isPending}
          onSubmit={submit}
        />

        {editing && existing ? (
          <View className="gap-2">
            {existing.status !== "to_buy" ? (
              <Button
                variant="outline"
                block
                label="Move back to to-buy"
                onPress={() => {
                  updateItem.mutate({ id: existing.id, patch: { status: "to_buy" } });
                  router.back();
                }}
              />
            ) : (
              <Button
                variant="ghost"
                block
                label="Skip this item"
                onPress={() => {
                  updateItem.mutate({ id: existing.id, patch: { status: "skipped" } });
                  router.back();
                }}
              />
            )}
            <Button
              variant="ghost"
              block
              label="Remove from list"
              onPress={() => setConfirmingDelete(true)}
            />
            <Text variant="caption" className="text-center">
              Added {new Date(existing.createdAt).toLocaleDateString()}
            </Text>
          </View>
        ) : null}
      </View>

      <Dialog
        visible={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title="Remove this item?"
        description="It will be deleted from your shopping list."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (existing) deleteItem.mutate(existing.id);
          router.back();
        }}
      />
    </Screen>
  );
}
