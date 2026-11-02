/**
 * The app runs on Philippine time. Timestamps are stored as timestamptz, so
 * "today" and day buckets are computed with this fixed offset (the PH has no DST).
 */
export const APP_UTC_OFFSET = "+08:00";
export const APP_TIME_ZONE = "Asia/Manila";

const OFFSET_MS = 8 * 60 * 60 * 1000;

/** Today's date (YYYY-MM-DD) in app time. */
export function todayKey(): string {
  return new Date(Date.now() + OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** App-time date key for a timestamptz string, or null if unparsable. */
export function toDateKey(timestamp: string): string | null {
  const time = Date.parse(timestamp);
  if (Number.isNaN(time)) return null;
  return new Date(time + OFFSET_MS).toISOString().slice(0, 10);
}

/** Every date key from `from` to `to`, inclusive. */
export function listDateKeys(from: string, to: string): string[] {
  const keys: string[] = [];
  for (let key = from; key <= to; key = addDays(key, 1)) keys.push(key);
  return keys;
}
