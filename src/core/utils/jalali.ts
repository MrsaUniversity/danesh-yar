import {
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  startOfMonth,
  subMonths,
} from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";
import { toPersianDigits } from "@/core/utils/digits";

export function formatJalaliDateFull(date: Date | string | number = new Date()): string {
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  return toPersianDigits(format(d, "EEEE d MMMM yyyy", { locale: faIR }));
}

export function formatJalaliMonthTitle(date: Date = new Date()): string {
  return toPersianDigits(format(date, "MMMM yyyy", { locale: faIR }));
}

export function formatJalaliShort(date: Date | string | number): string {
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return toPersianDigits(format(d, "yyyy/MM/dd", { locale: faIR }));
}

export function formatJalaliDateTime(date: Date | string | number): string {
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return toPersianDigits(format(d, "d MMMM yyyy، ساعت HH:mm", { locale: faIR }));
}

export function formatRelativeTimeFa(
  isoDate: string | number | Date,
  nowMs: number = Date.now()
): string {
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return "نامشخص";
  const diffSec = Math.max(0, Math.floor((nowMs - target) / 1000));
  if (diffSec < 60) return "لحظاتی پیش";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${toPersianDigits(diffMin)} دقیقه پیش`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${toPersianDigits(diffHours)} ساعت پیش`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${toPersianDigits(diffDays)} روز پیش`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${toPersianDigits(diffMonths)} ماه پیش`;
}

export function toIsoDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface JalaliCalendarCell {
  date: Date | null;
  dayNumberFa: string;
  isoDate: string | null;
  isToday: boolean;
}

/**
 * Returns Saturday-first (ش ی د س چ پ ج) calendar cells for the Jalali month containing `monthDate`.
 * In JS Date.getDay(): 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat.
 * Saturday-first index = (getDay(d) + 1) % 7.
 */
export function getJalaliMonthGrid(
  monthDate: Date,
  todayDate: Date = new Date()
): JalaliCalendarCell[] {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  const days = eachDayOfInterval({ start, end });

  const leadingEmpty = (getDay(start) + 1) % 7;
  const cells: JalaliCalendarCell[] = [];

  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({ date: null, dayNumberFa: "", isoDate: null, isToday: false });
  }

  for (const day of days) {
    cells.push({
      date: day,
      dayNumberFa: toPersianDigits(format(day, "d", { locale: faIR })),
      isoDate: toIsoDateKey(day),
      isToday: isSameDay(day, todayDate),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayNumberFa: "", isoDate: null, isToday: false });
  }

  return cells;
}

export function stepJalaliMonth(monthDate: Date, delta: number): Date {
  return delta >= 0 ? addMonths(monthDate, delta) : subMonths(monthDate, Math.abs(delta));
}

export function getCountdownBreakdown(
  targetIso: string,
  createdAtIso?: string,
  nowMs: number = Date.now()
): {
  days: number;
  hours: number;
  minutes: number;
  isPast: boolean;
  progressPercent: number;
} {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, isPast: false, progressPercent: 0 };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, isPast: true, progressPercent: 100 };
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  let progressPercent = 58;
  if (createdAtIso) {
    const startMs = new Date(createdAtIso).getTime();
    if (!Number.isNaN(startMs) && targetMs > startMs) {
      const elapsed = Math.max(0, nowMs - startMs);
      progressPercent = Math.min(
        100,
        Math.max(4, Math.round((elapsed / (targetMs - startMs)) * 100))
      );
    }
  }

  return { days, hours, minutes, isPast: false, progressPercent };
}

export function getCalendarDayDiff(targetIso: string, nowDate: Date = new Date()): number {
  const target = new Date(targetIso);
  if (Number.isNaN(target.getTime())) return 9999;
  return differenceInCalendarDays(target, nowDate);
}
