import { describe, it, expect } from "vitest";
import {
  formatJalaliDateFull,
  formatRelativeTimeFa,
  getCountdownBreakdown,
  getJalaliMonthGrid,
} from "@/core/utils/jalali";

describe("Jalali Calendar & Time Helpers", () => {
  it("formats Jalali full date with Persian digits", () => {
    const d = new Date("2026-12-06T12:00:00Z");
    const formatted = formatJalaliDateFull(d);
    expect(formatted).toContain("۱۴۰۵");
    expect(formatted).toContain("آذر");
  });

  it("builds a Saturday-first Jalali month grid with leading/trailing padding divisible by 7", () => {
    const d = new Date("2026-12-06T12:00:00Z");
    const grid = getJalaliMonthGrid(d, d);
    expect(grid.length % 7).toBe(0);
    const todayCells = grid.filter((c) => c.isToday);
    expect(todayCells).toHaveLength(1);
  });

  it("computes relative Persian time and exam countdown with mocked time", () => {
    const now = new Date("2026-12-06T12:00:00Z").getTime();
    expect(formatRelativeTimeFa("2026-12-06T09:00:00Z", now)).toBe("۳ ساعت پیش");

    const target = new Date("2026-12-27T15:15:00Z").toISOString();
    const start = new Date("2026-11-06T12:00:00Z").toISOString();
    const breakdown = getCountdownBreakdown(target, start, now);
    expect(breakdown.days).toBe(21);
    expect(breakdown.hours).toBe(3);
    expect(breakdown.minutes).toBe(15);
    expect(breakdown.isPast).toBe(false);
  });
});
