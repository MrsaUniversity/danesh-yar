"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, CheckCircle2, Flame, History, Sparkles } from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import {
  formatJalaliDateTime,
  formatRelativeTimeFa,
  getCalendarDayDiff,
  getCountdownBreakdown,
} from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { computeHabitStreak } from "./GoalsHabitsSection";
import { useExport } from "./useExportHelper";

const EVENT_LABELS: Record<string, string> = {
  login: "ورود به پنل",
  logout: "خروج از پنل",
  task_create: "ایجاد کار جدید",
  task_complete: "تکمیل کار",
  task_reopen: "بازگشایی کار",
  task_update: "ویرایش کار",
  note_create: "ساخت جزوه جدید",
  note_save: "ذخیره جزوه",
  flashcard_review: "مرور فلش‌کارت",
  quiz_finish: "پایان آزمون",
  timer_complete: "پایان جلسه تایمر",
  event_create: "ثبت رویداد تقویم",
  course_create: "افزودن درس",
  journal_save: "ثبت یادداشت محرمانه",
  export: "دریافت خروجی",
  backup_export: "پشتیبان‌گیری JSON",
  backup_restore: "بازیابی بکاپ",
  settings_mode: "تغییر حالت روز/شب",
  exam_countdown_update: "ویرایش تاریخ امتحان",
};

export function PreviewDigestContent({
  panel,
  compact = false,
  onNavigate,
}: {
  panel: PanelType;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const state = usePanelStore((s) => s.state);

  const digest = useMemo(() => {
    if (!state) return null;
    const now = new Date();
    const nowMs = now.getTime();
    const sinceIso = state.previousLoginAt || state.lastLoginAt || state.updatedAt;
    const sinceMs = new Date(sinceIso).getTime();

    const recentEvents = state.activityLog.filter(
      (e) => new Date(e.timestamp).getTime() >= sinceMs
    );
    const tasksCompleted = state.activityLog.filter(
      (e) => e.type === "task_complete" && new Date(e.timestamp).getTime() >= sinceMs
    ).length;
    const notesEdited = state.activityLog.filter(
      (e) =>
        (e.type === "note_save" || e.type === "note_create") &&
        new Date(e.timestamp).getTime() >= sinceMs
    ).length;
    const cardsReviewed = state.activityLog.filter(
      (e) => e.type === "flashcard_review" && new Date(e.timestamp).getTime() >= sinceMs
    ).length;
    const quizEvents = state.activityLog.filter(
      (e) => e.type === "quiz_finish" && new Date(e.timestamp).getTime() >= sinceMs
    );
    const studyMinutes = state.activityLog
      .filter((e) => e.type === "timer_complete" && new Date(e.timestamp).getTime() >= sinceMs)
      .reduce(
        (sum, e) => sum + (typeof e.payload?.minutes === "number" ? e.payload.minutes : 0),
        0
      );

    const overdueTasks = state.tasks.filter(
      (t) => t.status !== "done" && t.dueDate && getCalendarDayDiff(t.dueDate, now) < 0
    );
    const todayTasks = state.tasks.filter(
      (t) => t.status !== "done" && t.dueDate && getCalendarDayDiff(t.dueDate, now) === 0
    );
    const upcoming3Days = state.tasks.filter((t) => {
      if (t.status === "done" || !t.dueDate) return false;
      const diff = getCalendarDayDiff(t.dueDate, now);
      return diff > 0 && diff <= 3;
    });

    const flashcardsDue = state.flashcardDecks.reduce(
      (sum, d) => sum + d.cards.filter((c) => new Date(c.nextReviewAt).getTime() <= nowMs).length,
      0
    );

    const nightlyDue =
      panel === "girl" ? Object.keys(state.girlLegacyModules?.tradeLaw.srs ?? {}).length : 0;

    const countdown = getCountdownBreakdown(
      state.examCountdown.targetIso,
      state.examCountdown.createdAtIso,
      nowMs
    );
    const bestStreak = state.habits.reduce(
      (m, h) => Math.max(m, computeHabitStreak(h.completedDates)),
      0
    );

    return {
      sinceIso,
      changesCount: recentEvents.length,
      tasksCompleted,
      notesEdited,
      cardsReviewed,
      quizzesCount: quizEvents.length,
      lastQuizPercent:
        quizEvents[0] && typeof quizEvents[0].payload?.percent === "number"
          ? quizEvents[0].payload.percent
          : null,
      studyMinutes,
      overdueTasks,
      todayTasks,
      upcoming3Days,
      flashcardsDue,
      nightlyDue,
      countdown,
      bestStreak,
      timeline: state.activityLog.slice(0, 30),
    };
  }, [state, panel]);

  if (!state || !digest) return null;
  const sectionsCfg = state.settings.welcomeModalSections;
  const resumeRoute = state.lastStudyContext?.route || state.lastVisitedRoute || `/${panel}/tasks`;
  const resumeLabel = state.lastStudyContext?.label || "ادامه برنامه‌ریزی و مطالعه";

  return (
    <div className="flex flex-col gap-4">
      {/* Resume CTA + Last visit */}
      {sectionsCfg.sinceLastVisit && (
        <Card variant="glass" className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" />
              <h3 className="text-base font-extrabold">از آخرین بازدید تا الان</h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              آخرین بازدید: {formatRelativeTimeFa(digest.sinceIso)} (
              {formatJalaliDateTime(digest.sinceIso)}) • {toPersianDigits(digest.changesCount)}{" "}
              رویداد ثبت‌شده
            </p>
          </div>

          <Button asChild variant="gradient" size="sm" onClick={onNavigate}>
            <Link href={resumeRoute} className="gap-2">
              <span>ادامه از همین‌جا ({resumeLabel})</span>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* What you did */}
        {sectionsCfg.lastSession && (
          <Card variant="glass" className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-500" />
              <h3 className="text-base font-extrabold">آنچه در جلسه اخیر انجام دادی</h3>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-background/35 p-3">
                <p className="text-muted-foreground">کارهای تکمیل‌شده</p>
                <p className="mt-1 text-lg font-extrabold">
                  {toPersianDigits(digest.tasksCompleted)}
                </p>
              </div>
              <div className="rounded-xl bg-background/35 p-3">
                <p className="text-muted-foreground">دقایق مطالعه</p>
                <p className="mt-1 text-lg font-extrabold">
                  {toPersianDigits(digest.studyMinutes)} دقیقه
                </p>
              </div>
              <div className="rounded-xl bg-background/35 p-3">
                <p className="text-muted-foreground">جزوه‌های ویرایش‌شده</p>
                <p className="mt-1 text-lg font-extrabold">{toPersianDigits(digest.notesEdited)}</p>
              </div>
              <div className="rounded-xl bg-background/35 p-3">
                <p className="text-muted-foreground">فلش‌کارت / آزمون</p>
                <p className="mt-1 text-lg font-extrabold">
                  {toPersianDigits(digest.cardsReviewed)} / {toPersianDigits(digest.quizzesCount)}
                  {digest.lastQuizPercent !== null
                    ? ` (${toPersianDigits(digest.lastQuizPercent)}٪)`
                    : ""}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-background/30 px-3 py-2 text-xs">
              <Flame className="size-4 text-amber-500" />
              <span>
                بهترین زنجیره عادت فعلی: <strong>{toPersianDigits(digest.bestStreak)} روز</strong>
              </span>
            </div>
          </Card>
        )}

        {/* What you must do */}
        {sectionsCfg.mustDo && (
          <Card variant="glass" className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="size-5 text-primary" />
              <h3 className="text-base font-extrabold">کارهایی که باید انجام دهی</h3>
            </div>
            <ul className="flex flex-col gap-2 text-xs">
              <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                <span>کارهای معوقه</span>
                <Badge variant={digest.overdueTasks.length > 0 ? "destructive" : "secondary"}>
                  {toPersianDigits(digest.overdueTasks.length)}
                </Badge>
              </li>
              <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                <span>کارهای سررسید امروز</span>
                <Badge>{toPersianDigits(digest.todayTasks.length)}</Badge>
              </li>
              <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                <span>سررسید ۳ روز آینده</span>
                <Badge variant="outline">{toPersianDigits(digest.upcoming3Days.length)}</Badge>
              </li>
              <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                <span>فلش‌کارت‌های آماده مرور</span>
                <Badge variant="secondary">{toPersianDigits(digest.flashcardsDue)}</Badge>
              </li>
              {panel === "girl" && (
                <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                  <span>مرور شبانه واژگان حقوق تجارت</span>
                  <Badge variant="secondary">{toPersianDigits(digest.nightlyDue)} واژه</Badge>
                </li>
              )}
              <li className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2">
                <span>{state.examCountdown.title}</span>
                <Badge>{toPersianDigits(digest.countdown.days)} روز مانده</Badge>
              </li>
            </ul>
          </Card>
        )}
      </div>

      {/* Activity Timeline */}
      {!compact && sectionsCfg.timeline && (
        <Card variant="glass" className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="size-5 text-primary" />
            <h3 className="text-base font-extrabold">تایم‌لاین ۳۰ فعالیت اخیر</h3>
          </div>
          {digest.timeline.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              هنوز فعالیتی ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border/40">
              {digest.timeline.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-primary" />
                    <span className="font-bold">{EVENT_LABELS[ev.type] ?? ev.type}</span>
                    {typeof ev.payload?.title === "string" && (
                      <span className="text-muted-foreground">— {ev.payload.title}</span>
                    )}
                  </div>
                  <span className="text-muted-foreground">
                    {formatRelativeTimeFa(ev.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

export function PreviewSection({ panel }: { panel: PanelType }) {
  const { exportSection } = useExport();
  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="preview"
        title="پیش‌نمایش و خلاصه بازگشت"
        description="مرور تغییرات از آخرین بازدید، فعالیت‌های اخیر و برنامه‌های پیش‌رو"
        onExport={(fmt) => void exportSection("preview", fmt)}
      />
      <PreviewDigestContent panel={panel} />
    </div>
  );
}
