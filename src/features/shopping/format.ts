/**
 * Currency formatting for the shopping budget.
 *
 * The app has no locale/currency setting yet, so amounts are shown in a neutral
 * `$` with at most two decimals and integer values kept short.
 */
export function formatMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `$${text}`;
}
