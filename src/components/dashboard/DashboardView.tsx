"use client";

import React from "react";
import { usePanelStore } from "@/core/storage/store";
import type { PanelType } from "@/themes/types";
import { CalendarWidget } from "./CalendarWidget";
import { ExamCountdownWidget } from "./ExamCountdownWidget";
import { ImportantTasksWidget } from "./ImportantTasksWidget";
import { MyCoursesWidget } from "./MyCoursesWidget";
import { OverallProgressWidget } from "./OverallProgressWidget";
import {
  FlashcardsSummaryWidget,
  MonthlyStatsWidget,
  QuoteWidget,
  RecentNotesWidget,
} from "./RowThreeWidgets";
import { StudyTimerWidget } from "./StudyTimerWidget";
import { TodayTasksWidget } from "./TodayTasksWidget";

export function DashboardView({ panel }: { panel: PanelType }) {
  const hidden = new Set(usePanelStore((s) => s.state?.settings.hiddenWidgets ?? []));
  const compact = usePanelStore((s) => s.state?.settings.density === "compact");

  const gapClass = compact ? "gap-3" : "gap-5";

  return (
    <div className={`flex flex-col ${gapClass}`}>
      {/* Row 1: Calendar | Exam Countdown | Today's Tasks | Overall Progress */}
      <section
        className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[286px_228px_1fr_296px] ${gapClass}`}
      >
        {!hidden.has("calendar") && <CalendarWidget panel={panel} />}
        {!hidden.has("countdown") && <ExamCountdownWidget panel={panel} />}
        {!hidden.has("today-tasks") && <TodayTasksWidget panel={panel} />}
        {!hidden.has("progress") && <OverallProgressWidget />}
      </section>

      {/* Row 2: Important Tasks | Study Timer | My Courses */}
      <section
        className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[300px_278px_1fr] ${gapClass}`}
      >
        {!hidden.has("important-tasks") && <ImportantTasksWidget />}
        {!hidden.has("timer") && <StudyTimerWidget panel={panel} />}
        {!hidden.has("courses") && <MyCoursesWidget panel={panel} />}
      </section>

      {/* Row 3: Quote | Recent Notes | Flashcards | Monthly Stats */}
      <section
        className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[244px_1fr_254px_314px] ${gapClass}`}
      >
        {!hidden.has("quote") && <QuoteWidget panel={panel} />}
        {!hidden.has("recent-notes") && <RecentNotesWidget panel={panel} />}
        {!hidden.has("flashcards") && <FlashcardsSummaryWidget panel={panel} />}
        {!hidden.has("monthly-stats") && <MonthlyStatsWidget />}
      </section>
    </div>
  );
}
