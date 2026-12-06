"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import type { PanelType } from "@/themes/types";
import { CalendarSection } from "./CalendarSection";
import { CoursesSection } from "./CoursesSection";
import { ExamsSection } from "./ExamsSection";
import { FlashcardsSection } from "./FlashcardsSection";
import { GoalsHabitsSection } from "./GoalsHabitsSection";
import { JournalSection } from "./JournalSection";
import { NotesSection } from "./NotesSection";
import { PreviewSection } from "./PreviewSection";
import { ProjectsSection } from "./ProjectsSection";
import { ReportsSection } from "./ReportsSection";
import { ResearchSection } from "./ResearchSection";
import { SettingsSection } from "./SettingsSection";
import { TasksSection } from "./TasksSection";
import { TimerSection } from "./TimerSection";

export function SectionDispatcher({
  panel,
  section,
  renderGirlModule,
}: {
  panel: PanelType;
  section: string;
  renderGirlModule?: (slug: "trade-law" | "oil-disputes") => React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const activeModule = searchParams.get("module");

  switch (section) {
    case "calendar":
      return <CalendarSection panel={panel} />;
    case "tasks":
      return <TasksSection panel={panel} />;
    case "courses":
      return (
        <CoursesSection
          panel={panel}
          activeModule={activeModule}
          renderGirlModule={renderGirlModule}
        />
      );
    case "notes":
      return <NotesSection panel={panel} />;
    case "flashcards":
      return <FlashcardsSection panel={panel} />;
    case "exams":
      return <ExamsSection panel={panel} />;
    case "research":
      if (panel !== "girl") {
        return (
          <Card variant="glass" className="p-8 text-center text-sm">
            این بخش مخصوص پنل مرسا است.
          </Card>
        );
      }
      return <ResearchSection />;
    case "projects":
      if (panel !== "boy") {
        return (
          <Card variant="glass" className="p-8 text-center text-sm">
            این بخش مخصوص پنل هاتف است.
          </Card>
        );
      }
      return <ProjectsSection />;
    case "timer":
      return <TimerSection panel={panel} />;
    case "goals":
      return <GoalsHabitsSection panel={panel} />;
    case "journal":
      return <JournalSection panel={panel} />;
    case "reports":
      return <ReportsSection panel={panel} />;
    case "preview":
      return <PreviewSection panel={panel} />;
    case "settings":
      return <SettingsSection panel={panel} />;
    default:
      return (
        <Card variant="glass" className="p-8 text-center text-sm">
          بخش مورد نظر یافت نشد.
        </Card>
      );
  }
}
