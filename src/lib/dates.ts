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
