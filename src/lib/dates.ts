/** Local calendar date as `YYYY-MM-DD` (used for `outfit_history.worn_date`). */
export function todayLocal(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Full ISO timestamp. */
export function nowIso(date: Date = new Date()): string {
  return date.toISOString();
}

/** Parse a `YYYY-MM-DD` date into a local Date at midnight. */
export function parseLocalDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Shift a `YYYY-MM-DD` date by whole days (local calendar). */
export function addDaysLocal(date: string, days: number): string {
  const parsed = parseLocalDate(date);
  parsed.setDate(parsed.getDate() + days);
  return todayLocal(parsed);
}

/** Monday of the week containing `date`, as `YYYY-MM-DD`. */
export function startOfWeekLocal(date: string): string {
  const parsed = parseLocalDate(date);
  const offset = (parsed.getDay() + 6) % 7; // Monday = 0 … Sunday = 6
  parsed.setDate(parsed.getDate() - offset);
  return todayLocal(parsed);
}

/** First day of the month containing `date`, as `YYYY-MM-DD`. */
export function startOfMonthLocal(date: string): string {
  const parsed = parseLocalDate(date);
  return todayLocal(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
}
