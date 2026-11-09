import { useMemo, useState } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Minus, Plus } from "lucide-react-native";

import { useTheme } from "@/theme";
import { Text } from "@/ui";

export interface BrushSizeSliderProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

const KNOB = 22;

/**
 * Drag-to-set brush size with a live preview dot (diameter tracks the value).
 * The ± buttons keep it usable with a screen reader and for fine steps.
 */
export function BrushSizeSlider({ value, min, max, onChange }: BrushSizeSliderProps) {
  const { colors } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const fraction = max > min ? (value - min) / (max - min) : 0;
  const step = Math.max(1, Math.round((max - min) / 20));

  const gesture = useMemo(() => {
    const update = (x: number) => {
      if (trackWidth <= 0) return;
      const t = Math.min(1, Math.max(0, x / trackWidth));
      onChange(min + t * (max - min));
    };
    return Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .onBegin((event) => update(event.x))
      .onUpdate((event) => update(event.x));
  }, [trackWidth, min, max, onChange]);

  const preview = 6 + fraction * 22;

  return (
    <View className="flex-row items-center gap-3 rounded-md border border-border bg-muted px-3 py-2">
      <Text variant="label">Brush size</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease Brush size"
        disabled={value <= min}
        onPress={() => onChange(value - step)}
        className="h-8 w-8 items-center justify-center rounded-md bg-card active:opacity-70"
      >
        <Minus size={14} color={colors.foreground} />
      </Pressable>
      <GestureDetector gesture={gesture}>
        <View
          className="h-8 flex-1 justify-center"
          onLayout={(event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel="Brush size"
          accessibilityValue={{ min, max, now: value }}
        >
          <View className="h-1 rounded-full bg-border" />
          <View
            className="absolute h-1 rounded-full bg-primary"
            style={{ width: fraction * trackWidth }}
          />
          <View
            className="absolute rounded-full border-2 border-card bg-primary"
            style={{
              width: KNOB,
              height: KNOB,
              left: Math.max(0, fraction * trackWidth - KNOB / 2),
            }}
          />
        </View>
      </GestureDetector>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase Brush size"
        disabled={value >= max}
        onPress={() => onChange(value + step)}
        className="h-8 w-8 items-center justify-center rounded-md bg-card active:opacity-70"
      >
        <Plus size={14} color={colors.foreground} />
      </Pressable>
      <View className="h-8 w-8 items-center justify-center">
        <View
          className="rounded-full bg-foreground"
          style={{ width: preview, height: preview }}
        />
      </View>
    </View>
  );
}
