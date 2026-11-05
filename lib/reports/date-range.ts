import { addDays, todayKey } from "@/lib/app-time";

export type ReportPreset = "today" | "7d" | "month" | "last-month" | "custom";

export type ReportRange = {
  preset: ReportPreset;
  from: string;
  to: string;
};

export const REPORT_PRESETS: {
  key: Exclude<ReportPreset, "custom">;
  label: string;
}[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "last-month", label: "Last month" },
];

const MAX_RANGE_DAYS = 366;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function isDateKey(value: string | undefined): value is string {
  if (!value || !DATE_KEY.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** First day of the month containing `key` (YYYY-MM-DD). */
function monthStart(key: string) {
  return `${key.slice(0, 7)}-01`;
}

export function presetRange(preset: Exclude<ReportPreset, "custom">): ReportRange {
  const today = todayKey();

  switch (preset) {
    case "today":
      return { preset, from: today, to: today };
    case "7d":
      return { preset, from: addDays(today, -6), to: today };
    case "month":
      return { preset, from: monthStart(today), to: today };
    case "last-month": {
      const lastDayPrev = addDays(monthStart(today), -1);
      return { preset, from: monthStart(lastDayPrev), to: lastDayPrev };
    }
  }
}

/** A single report day from ?date=…; invalid or future dates fall back to today. */
export function resolveSummaryDate(date: string | undefined): string {
  const today = todayKey();
  return isDateKey(date) && date <= today ? date : today;
}

/**
 * Reads ?range=…&from=…&to=… from the URL. Anything invalid falls back to the
 * last 7 days, and custom ranges are capped so one page can't load years of sales.
 */
export function resolveReportRange(params: {
  range?: string;
  from?: string;
  to?: string;
}): ReportRange {
  if (isDateKey(params.from) && isDateKey(params.to)) {
    let { from, to } = params;
    if (from > to) [from, to] = [to, from];
    if (daysBetween(from, to) >= MAX_RANGE_DAYS) {
      from = addDays(to, -(MAX_RANGE_DAYS - 1));
    }
    return { preset: "custom", from, to };
  }

  const preset = REPORT_PRESETS.find((item) => item.key === params.range);
  return presetRange(preset?.key ?? "7d");
}
