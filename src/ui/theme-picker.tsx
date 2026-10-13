import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";

import { cn } from "@/lib/cn";
import { PALETTE_LIST, type PaletteTheme } from "@/theme/palettes";
import { useTheme } from "@/theme";

import { Text } from "./text";

export interface ThemePickerProps {
  className?: string;
}

/**
 * Grid of colour schemes. Each tile previews the palette's own colours and
 * applies it on tap (palette-only theming — no separate light/dark control).
 */
export function ThemePicker({ className }: ThemePickerProps) {
  const { paletteId, setPaletteId, colors } = useTheme();

  return (
    <View className={cn("flex-row flex-wrap", className)} style={{ gap: 12 }}>
      {PALETTE_LIST.map((theme) => {
        const selected = theme.id === paletteId;
        return (
          <Pressable
            key={theme.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={theme.name}
            onPress={() => setPaletteId(theme.id)}
            style={{ width: "48%" }}
            className={cn(
              "gap-2 rounded-lg border bg-card p-3 active:opacity-80",
              selected ? "border-primary" : "border-border",
            )}
          >
            <PalettePreview theme={theme} />
            <View className="flex-row items-center justify-between gap-1">
              <View className="flex-1">
                <Text variant="caption" numberOfLines={1}>
                  {theme.family}
                </Text>
                <Text variant="label" numberOfLines={1}>
                  {theme.name}
                </Text>
              </View>
              {selected ? <Check size={16} color={colors.primary} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Miniature of a palette: background strip, a card surface and the accent. */
function PalettePreview({ theme }: { theme: PaletteTheme }) {
  const { colors } = theme;
  return (
    <View
      className="h-12 flex-row items-center gap-2 rounded-md border px-2"
      style={{ backgroundColor: colors.background, borderColor: colors.border }}
    >
      <View
        className="h-8 flex-1 rounded-sm"
        style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}
      />
      <View
        style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.muted }}
      />
      <View
        style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primary }}
      />
    </View>
  );
}
