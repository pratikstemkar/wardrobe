import { useState } from "react";
import { View } from "react-native";

import type { ColorId } from "@/core/color/palette";
import type { ClothingCategory, Occasion, Season, ShoppingPriority } from "@/core/types/enums";
import {
  CATEGORY_OPTIONS,
  OCCASION_OPTIONS,
  SEASON_OPTIONS,
  SHOPPING_PRIORITY_OPTIONS,
} from "@/core/types/labels";
import { Button, ColorPicker, Field, Input, OptionChips } from "@/ui";

export interface ShoppingFormValues {
  name: string;
  category: ClothingCategory;
  colors: ColorId[];
  priority: ShoppingPriority;
  priceEstimate: number | null;
  seasons: Season[];
  occasions: Occasion[];
  notes: string | null;
}

export interface ShoppingFormProps {
  initialValues?: Partial<ShoppingFormValues>;
  submitLabel: string;
  submitting?: boolean;
  onSubmit: (values: ShoppingFormValues) => void;
}

/** Manual add/edit form for a shopping-list entry. */
export function ShoppingForm({
  initialValues,
  submitLabel,
  submitting = false,
  onSubmit,
}: ShoppingFormProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [category, setCategory] = useState<ClothingCategory>(initialValues?.category ?? "top");
  const [colors, setColors] = useState<ColorId[]>(initialValues?.colors ?? []);
  const [priority, setPriority] = useState<ShoppingPriority>(initialValues?.priority ?? "medium");
  const [price, setPrice] = useState(
    initialValues?.priceEstimate != null ? String(initialValues.priceEstimate) : "",
  );
  const [seasons, setSeasons] = useState<Season[]>(initialValues?.seasons ?? []);
  const [occasions, setOccasions] = useState<Occasion[]>(initialValues?.occasions ?? []);
  const [notes, setNotes] = useState(initialValues?.notes ?? "");

  const canSubmit = name.trim().length > 0 && !submitting;

  const submit = () => {
    if (!canSubmit) return;
    const parsed = Number.parseFloat(price.replace(/[^0-9.]/g, ""));
    onSubmit({
      name: name.trim(),
      category,
      colors,
      priority,
      priceEstimate: Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
      seasons,
      occasions,
      notes: notes.trim().length > 0 ? notes.trim() : null,
    });
  };

  return (
    <View className="gap-4">
      <Field label="What is it?">
        <Input
          value={name}
          onChangeText={setName}
          placeholder="White oxford shirt"
          maxLength={80}
        />
      </Field>

      <Field label="Category">
        <OptionChips
          options={CATEGORY_OPTIONS}
          value={[category]}
          single
          onChange={(next) => {
            const value = next[0];
            if (value) setCategory(value);
          }}
        />
      </Field>

      <Field label="Colours" hint="Up to four — the first is the main colour.">
        <ColorPicker value={colors} multiple max={4} onChange={setColors} />
      </Field>

      <Field label="Priority">
        <OptionChips
          options={SHOPPING_PRIORITY_OPTIONS}
          value={[priority]}
          single
          onChange={(next) => {
            const value = next[0];
            if (value) setPriority(value);
          }}
        />
      </Field>

      <Field label="Price estimate" hint="Optional — used for the budget summary.">
        <Input
          value={price}
          onChangeText={setPrice}
          placeholder="0.00"
          keyboardType="decimal-pad"
          maxLength={12}
        />
      </Field>

      <Field label="Seasons">
        <OptionChips options={SEASON_OPTIONS} value={seasons} onChange={setSeasons} />
      </Field>

      <Field label="Occasions">
        <OptionChips options={OCCASION_OPTIONS} value={occasions} onChange={setOccasions} />
      </Field>

      <Field label="Notes">
        <Input
          value={notes}
          onChangeText={setNotes}
          placeholder="Size, store, colour code…"
          multiline
          maxLength={280}
          className="h-24 py-3"
        />
      </Field>

      <Button block label={submitLabel} disabled={!canSubmit} loading={submitting} onPress={submit} />
    </View>
  );
}
