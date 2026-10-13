import { addDaysLocal } from "@/lib/dates";

/** Local time-of-day for a stored `worn_at` timestamp, or null if unparseable. */
export function formatWornTime(wornAt: string): string | null {
  const date = new Date(wornAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Section heading: "Today" / "Yesterday" / "Mon, 5 Oct". */
export function relativeDateLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDaysLocal(today, -1)) return "Yesterday";
  return formatCalendarDate(date);
}

function formatCalendarDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
