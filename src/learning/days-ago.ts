import { DAY_MS } from "./scheduler";

/**
 * "less than a day ago", "1 day ago", "3 days ago". Whole elapsed days, no timezones, as the next
 * review is worded (src/learning/status.ts). The database writes the time and the app reads the
 * clock, so a time slightly ahead counts as now.
 */
export function daysAgo(from: Date, now: Date) {
  const days = Math.max(0, Math.floor((now.getTime() - from.getTime()) / DAY_MS));
  return days === 0 ? "less than a day ago" : `${days} ${days === 1 ? "day" : "days"} ago`;
}
