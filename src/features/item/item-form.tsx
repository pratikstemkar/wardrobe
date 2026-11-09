import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import {
  CATEGORY_OPTIONS,
  FIT_OPTIONS,
  FORMALITY_OPTIONS,
  OCCASION_OPTIONS,
  PATTERN_OPTIONS,
  SEASON_OPTIONS,
} from "@/core/types/labels";
import { Button, ColorPicker, Field, Input, OptionChips } from "@/ui";

import {
  defaultItemFormValues,
  itemFormSchema,
  type ItemFormValues,
} from "./item-form-schema";

export interface ItemFormProps {
  defaultValues?: Partial<ItemFormValues>;
  submitLabel?: string;
  submitting?: boolean;
  onSubmit: (values: ItemFormValues) => void | Promise<void>;
  onCancel?: () => void;
}

/** Attribute form shared by the Add flow and the item details edit mode. */
export function ItemForm({
  defaultValues,
  submitLabel = "Save item",
  submitting = false,
  onSubmit,
  onCancel,
}: ItemFormProps) {
  const { control, handleSubmit } = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: { ...defaultItemFormValues, ...defaultValues },
  });

  return (
    <View className="gap-5">
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Input
            label="Name"
            placeholder="e.g. Navy oxford shirt"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="category"
        render={({ field, fieldState }) => (
          <Field label="Category" error={fieldState.error?.message}>
            <OptionChips
              options={CATEGORY_OPTIONS}
              value={[field.value]}
              single
              onChange={(next) => {
                const value = next[0];
                if (value !== undefined) field.onChange(value);
              }}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="primaryColor"
        render={({ field, fieldState }) => (
          <Field label="Primary colour" error={fieldState.error?.message}>
            <ColorPicker
              value={[field.value]}
              onChange={(next) => {
                const value = next[0];
                if (value !== undefined) field.onChange(value);
              }}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="secondaryColors"
        render={({ field }) => (
          <Field label="Other colours" hint="Optional — up to four">
            <ColorPicker
              multiple
              max={4}
              value={field.value}
              onChange={field.onChange}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="pattern"
        render={({ field, fieldState }) => (
          <Field label="Pattern" error={fieldState.error?.message}>
            <OptionChips
              options={PATTERN_OPTIONS}
              value={[field.value]}
              single
              onChange={(next) => {
                const value = next[0];
                if (value !== undefined) field.onChange(value);
              }}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="formality"
        render={({ field, fieldState }) => (
          <Field label="Formality" error={fieldState.error?.message}>
            <OptionChips
              options={FORMALITY_OPTIONS}
              value={[field.value]}
              single
              onChange={(next) => {
                const value = next[0];
                if (value !== undefined) field.onChange(value);
              }}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="seasons"
        render={({ field, fieldState }) => (
          <Field label="Seasons" error={fieldState.error?.message}>
            <OptionChips options={SEASON_OPTIONS} value={field.value} onChange={field.onChange} />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="occasions"
        render={({ field }) => (
          <Field label="Occasions" hint="Leave empty if it suits anything">
            <OptionChips options={OCCASION_OPTIONS} value={field.value} onChange={field.onChange} />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="fit"
        render={({ field, fieldState }) => (
          <Field label="Fit" error={fieldState.error?.message}>
            <OptionChips
              options={FIT_OPTIONS}
              value={[field.value]}
              single
              onChange={(next) => {
                const value = next[0];
                if (value !== undefined) field.onChange(value);
              }}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="subcategory"
        render={({ field, fieldState }) => (
          <Input
            label="Subcategory"
            hint="Optional, e.g. t-shirt or jeans"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="material"
        render={({ field, fieldState }) => (
          <Input
            label="Material"
            hint="Optional, e.g. linen"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <View className="gap-3 pt-1">
        <Button
          block
          label={submitLabel}
          loading={submitting}
          onPress={() => void handleSubmit((values) => onSubmit(values))()}
        />
        {onCancel ? (
          <Button block variant="ghost" label="Cancel" disabled={submitting} onPress={onCancel} />
        ) : null}
      </View>
    </View>
  );
}
