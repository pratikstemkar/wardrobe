export type ThemeMode = "light" | "dark" | "system";
export type ThemeScheme = "light" | "dark";

/**
 * Resolve the concrete colour scheme for a user preference.
 *
 * When the preference is "system" we fall back to the device scheme, and to
 * light when the device has no preference (e.g. mid-load). Pure function so
 * the behaviour is unit tested without a device (PLAN.md Phase 1).
 */
export function resolveScheme(
  mode: ThemeMode,
  systemScheme: string | null | undefined,
): ThemeScheme {
  if (mode === "system") {
    return systemScheme === "dark" ? "dark" : "light";
  }
  return mode;
}
