import type { Palette } from "@/theme/tokens";

/** Palette used by component tests so they don't need the NativeWind runtime. */
export const mockColors: Palette = {
  background: "#FAF7F2",
  foreground: "#1C1917",
  card: "#FFFFFF",
  muted: "#F3EFE8",
  mutedForeground: "#6B6660",
  border: "#E5DFD5",
  primary: "#B98420",
  primaryForeground: "#FFFFFF",
  destructive: "#C2482F",
  success: "#4E7A3D",
};
