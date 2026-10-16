/**
 * Next collision-free default name for an outfit.
 *
 * Given a base like `"Casual look"` and the names already saved, returns
 * `"Casual look 1"`, `"Casual look 2"`, … It matches the base with or without a
 * trailing number (case-insensitive) and continues from the highest one, so a
 * deleted middle entry never produces a duplicate.
 *
 * Pure and RN-free so both the Today actions and the builder can share it.
 */
export function nextOutfitName(
  baseName: string,
  existingNames: readonly (string | null | undefined)[],
): string {
  const base = baseName.trim();
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(?: (\\d+))?$`, "i");

  let highest = 0;
  for (const name of existingNames) {
    if (!name) continue;
    const match = pattern.exec(name.trim());
    if (!match) continue;
    const value = match[1] ? Number.parseInt(match[1], 10) : 0;
    if (Number.isFinite(value) && value > highest) highest = value;
  }

  return `${base} ${highest + 1}`;
}
