"use client";

import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { toIsoDateKey } from "@/core/utils/jalali";

export function OverallProgressWidget() {
  const state = usePanelStore((s) => s.state);

  const { percent, bars } = useMemo(() => {
    if (!state) {
      return { percent: 0, bars: [25, 45, 35, 65, 90, 75] };
    }
    const totalTasks = state.tasks.length;
    const doneTasks = state.tasks.filter((t) => t.status === "done").length;
    const taskRatio = totalTasks > 0 ? doneTasks / totalTasks : 0;

    const todayMinutes = state.focusSessions
      .filter((f) => f.completedAt.slice(0, 10) === toIsoDateKey(new Date()))
      .reduce((acc, s) => acc + s.minutes, 0);
    const goalRatio = Math.min(1, todayMinutes / Math.max(1, state.settings.dailyStudyGoalMinutes));

    const computedPercent = Math.round((taskRatio * 0.7 + goalRatio * 0.3) * 100);

    // Last 6 days activity bars
    const dayCounts: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toIsoDateKey(d);
      const mins = state.focusSessions
        .filter((f) => f.completedAt.slice(0, 10) === key)
        .reduce((a, b) => a + b.minutes, 0);
      const completed = state.tasks.filter(
        (t) => t.completedAt && t.completedAt.slice(0, 10) === key
      ).length;
      dayCounts.push(mins + completed * 20);
    }
    const maxVal = Math.max(30, ...dayCounts);
    const normalizedBars = dayCounts.map((v) => Math.max(14, Math.round((v / maxVal) * 100)));

    return { percent: computedPercent, bars: normalizedBars };
  }, [state]);

  const circumference = 276.46;
  const dashOffset = circumference - (circumference * percent) / 100;

  return (
    <Card
      variant="glass"
      className="flex flex-col justify-between p-4"
      data-testid="widget-overall-progress"
    >
      <h3 className="text-base font-extrabold">پیشرفت کلی شما</h3>

      <div className="flex flex-1 items-center justify-between gap-3">
        {/* 6 Vertical Mini Bars */}
        <div className="flex flex-1 flex-col items-center">
          <div dir="ltr" className="flex h-[88px] w-full items-end justify-center gap-1.5">
            {bars.map((h, i) => (
              <div
                key={i}
                className="w-3 rounded-t-md bg-primary transition-all"
                style={{
                  height: `${h}%`,
                  opacity: 0.4 + (i / 5) * 0.6,
                }}
              />
            ))}
          </div>
          <span className="mt-1.5 text-[11px] whitespace-nowrap text-muted-foreground">
            عملکرد ۶ روز اخیر
          </span>
        </div>

        {/* Donut Ring */}
        <div className="flex shrink-0 flex-col items-center">
          <div className="relative flex size-[100px] items-center justify-center">
            <svg className="size-full -rotate-90" viewBox="0 0 108 108" aria-hidden="true">
              <circle
                cx="54"
                cy="54"
                r="44"
                fill="none"
                stroke="currentColor"
                className="text-primary/20"
                strokeWidth="8"
              />
              <circle
                cx="54"
                cy="54"
                r="44"
                fill="none"
                stroke="currentColor"
                className="text-primary transition-all duration-500"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute text-xl font-extrabold tabular-nums">
              {toPersianDigits(percent)}٪
            </span>
          </div>
          <span className="mt-0.5 text-xs font-bold text-emerald-500">رو به رشد</span>
        </div>
      </div>
    </Card>
  );
}
