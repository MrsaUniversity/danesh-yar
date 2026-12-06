"use client";

import React, { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliShort, toIsoDateKey } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { computeHabitStreak } from "./GoalsHabitsSection";
import { useExport } from "./useExportHelper";

const chartConfig = {
  minutes: {
    label: "دقیقه مطالعه",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function ReportsSection({ panel }: { panel: PanelType }) {
  const { exportSection } = useExport();
  const state = usePanelStore((s) => s.state);

  const stats = useMemo(() => {
    if (!state) {
      return {
        totalHours: 0,
        doneTasks: 0,
        totalTasks: 0,
        quizAccuracy: 0,
        bestStreak: 0,
        dailyData: [] as Array<{ day: string; minutes: number }>,
      };
    }

    const totalMins = state.focusSessions.reduce((a, b) => a + b.minutes, 0);
    const doneTasks = state.tasks.filter((t) => t.status === "done").length;

    let qTotal = 0;
    let qCorrect = 0;
    for (const q of state.quizzes) {
      for (const att of q.attempts) {
        qCorrect += att.score;
        qTotal += att.total;
      }
    }
    const quizAccuracy = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : 0;

    const bestStreak = state.habits.reduce(
      (max, h) => Math.max(max, computeHabitStreak(h.completedDates)),
      0
    );

    const dailyData: Array<{ day: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ymd = toIsoDateKey(d);
      const mins = state.focusSessions
        .filter((s) => s.completedAt.slice(0, 10) === ymd)
        .reduce((a, b) => a + b.minutes, 0);
      dailyData.push({ day: formatJalaliShort(ymd).slice(5), minutes: mins });
    }

    return {
      totalHours: Number((totalMins / 60).toFixed(1)),
      doneTasks,
      totalTasks: state.tasks.length,
      quizAccuracy,
      bestStreak,
      dailyData,
    };
  }, [state]);

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="reports"
        title="گزارش پیشرفت"
        description="تحلیل آمار مطالعه، تکالیف انجام‌شده، دقت آزمون‌ها و تداوم عادت‌ها"
        onExport={(fmt) => void exportSection("reports", fmt)}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card variant="glass" className="p-4">
          <p className="text-xs text-muted-foreground">مجموع ساعت مطالعه</p>
          <p className="mt-1 text-2xl font-extrabold">{toPersianDigits(stats.totalHours)} ساعت</p>
        </Card>
        <Card variant="glass" className="p-4">
          <p className="text-xs text-muted-foreground">تکالیف تکمیل‌شده</p>
          <p className="mt-1 text-2xl font-extrabold">
            {toPersianDigits(stats.doneTasks)} از {toPersianDigits(stats.totalTasks)}
          </p>
        </Card>
        <Card variant="glass" className="p-4">
          <p className="text-xs text-muted-foreground">میانگین دقت آزمون‌ها</p>
          <p className="mt-1 text-2xl font-extrabold">{toPersianDigits(stats.quizAccuracy)}٪</p>
        </Card>
        <Card variant="glass" className="p-4">
          <p className="text-xs text-muted-foreground">بهترین زنجیره عادت</p>
          <p className="mt-1 text-2xl font-extrabold">{toPersianDigits(stats.bestStreak)} روز</p>
        </Card>
      </div>

      <Card variant="glass" className="p-5">
        <h3 className="mb-4 text-base font-extrabold">روند دقایق مطالعه در ۷ روز گذشته</h3>
        <div dir="ltr" className="h-[280px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <BarChart data={stats.dailyData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="day" />
              <YAxis />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="minutes" fill="var(--color-minutes)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </div>
      </Card>
    </div>
  );
}
