import { Pressable, View } from "react-native";

import { COLOR_DEFINITIONS, colorHex, type ColorId } from "@/core/color/palette";
import { cn } from "@/lib/cn";

export interface ColorSwatchProps {
  color: ColorId;
  size?: number;
  className?: string;
}

/** Small colour dot used in grids, chips and lists. */
export function ColorSwatch({ color, size = 16, className }: ColorSwatchProps) {
  return (
    <View
      className={cn("rounded-full border border-border", className)}
      style={{ width: size, height: size, backgroundColor: colorHex(color) }}
    />
  );
}

export interface ColorPickerProps {
  value: ColorId[];
  onChange: (next: ColorId[]) => void;
  /** Allow several colours (secondary colours). */
  multiple?: boolean;
  /** Cap when `multiple` is on. */
  max?: number;
  className?: string;
}

/** Manual colour picker over the named palette (no auto-extraction). */
export function ColorPicker({
  value,
  onChange,
  multiple = false,
  max,
  className,
}: ColorPickerProps) {
  const toggle = (id: ColorId) => {
    if (!multiple) {
      onChange([id]);
      return;
    }
    if (value.includes(id)) {
      onChange(value.filter((current) => current !== id));
      return;
    }
    if (max !== undefined && value.length >= max) return;
    onChange([...value, id]);
  };

  return (
    <View className={cn("flex-row flex-wrap gap-1.5", className)}>
      {COLOR_DEFINITIONS.map((definition) => {
        const selected = value.includes(definition.id);
        return (
          <Pressable
            key={definition.id}
            accessibilityRole="button"
            accessibilityLabel={definition.label}
            accessibilityState={{ selected }}
            onPress={() => toggle(definition.id)}
            className={cn(
              "h-10 w-10 items-center justify-center rounded-full border-2 active:opacity-80",
              selected ? "border-primary" : "border-transparent",
            )}
          >
            <View
              className={cn(
                "h-7 w-7 rounded-full",
                definition.id === "white" || definition.id === "cream" ? "border border-border" : "",
              )}
              style={{ backgroundColor: definition.hex }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
