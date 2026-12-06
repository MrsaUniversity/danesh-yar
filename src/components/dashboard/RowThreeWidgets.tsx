"use client";

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, FileText, Layers, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { formatRelativeTimeFa } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType } from "@/themes";

export function QuoteWidget({ panel }: { panel: PanelType }) {
  const theme = getThemeConfig(panel);
  const decorations = usePanelStore((s) => s.state?.settings.decorationsEnabled ?? true);

  return (
    <Card
      variant="quote"
      className="relative flex flex-col items-center justify-center overflow-visible p-4 text-center"
      data-testid="widget-quote"
    >
      {panel === "girl" ? (
        <>
          <span
            aria-hidden="true"
            className="absolute top-2 right-3 text-3xl leading-none font-extrabold text-white/80 select-none"
          >
            “
          </span>
          <Sparkles className="absolute top-3 left-3 size-4 text-white/90" aria-hidden="true" />
          <p className="relative z-10 pb-2 text-sm leading-relaxed font-bold">
            {theme.quoteText}
            <br />
            <span>{theme.quoteSubtext}</span>
          </p>
          {decorations && (
            <div
              aria-hidden="true"
              className="dy-feather-mask pointer-events-none absolute -bottom-2.5 -left-2.5 z-20 h-16 w-20"
            >
              <Image
                src="/art/girl-bow.png"
                alt="روبان صورتی"
                fill
                sizes="80px"
                className="object-contain"
              />
            </div>
          )}
        </>
      ) : (
        <>
          <span
            dir="ltr"
            aria-hidden="true"
            className="absolute top-2.5 right-3.5 text-2xl font-extrabold text-cyan-300/60 select-none"
          >
            {"{"}
          </span>
          <span
            dir="ltr"
            aria-hidden="true"
            className="absolute bottom-2.5 left-3.5 text-2xl font-extrabold text-cyan-300/60 select-none"
          >
            {"}"}
          </span>
          <p className="relative z-10 px-3 text-sm leading-relaxed font-bold">
            {theme.quoteText}
            <br />
            {theme.quoteSubtext}
          </p>
        </>
      )}
    </Card>
  );
}

export function RecentNotesWidget({ panel }: { panel: PanelType }) {
  const theme = getThemeConfig(panel);
  const notes = usePanelStore((s) => s.state?.notes ?? []);
  const latest = useMemo(
    () => [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0],
    [notes]
  );

  return (
    <Card
      variant="glass"
      className="relative flex flex-col justify-between overflow-hidden p-4"
      data-testid="widget-recent-notes"
    >
      <div className="relative z-10 flex items-center justify-between rounded-xl border-b border-border/50 bg-background/25 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <FileText className="size-4 text-primary" aria-hidden="true" />
          <h3 className="text-base font-extrabold">یادداشت‌های اخیر</h3>
        </div>
        <Link
          href={`/${panel}/notes`}
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          مشاهده همه ←
        </Link>
      </div>

      <div className="relative z-10 mt-2 pe-16">
        {latest ? (
          <>
            <p className="line-clamp-2 text-sm font-semibold">{latest.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatRelativeTimeFa(latest.updatedAt)}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">هنوز یادداشتی ننوشته‌ای.</p>
        )}
      </div>

      <div
        aria-hidden="true"
        className="dy-feather-mask pointer-events-none absolute bottom-2 left-2 size-20"
      >
        <Image
          src={theme.notebookImage}
          alt="دفترچه یادداشت"
          fill
          sizes="80px"
          className="object-contain"
        />
      </div>
    </Card>
  );
}

export function FlashcardsSummaryWidget({ panel }: { panel: PanelType }) {
  const theme = getThemeConfig(panel);
  const state = usePanelStore((s) => s.state);

  const deckCount = state?.flashcardDecks.length ?? 0;
  const dueCount = useMemo(() => {
    if (!state) return 0;
    const now = Date.now();
    return state.flashcardDecks.reduce(
      (sum, d) => sum + d.cards.filter((c) => new Date(c.nextReviewAt).getTime() <= now).length,
      0
    );
  }, [state]);

  return (
    <Card
      variant="glass"
      className="relative flex flex-col justify-between overflow-hidden p-4"
      data-testid="widget-flashcards"
    >
      <div className="relative z-10 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          <h3 className="text-base font-extrabold">فلش‌کارت‌ها</h3>
        </div>
        {dueCount > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            {toPersianDigits(dueCount)} سررسید
          </Badge>
        )}
      </div>

      <div className="relative z-10 flex flex-col items-start gap-2">
        <p className="text-sm font-semibold">بسته‌های شما: {toPersianDigits(deckCount)}</p>
        <Button asChild variant="gradient" size="xs" className="px-3.5 py-1.5 text-xs">
          <Link href={`/${panel}/flashcards`}>شروع مرور ←</Link>
        </Button>
      </div>

      <div
        aria-hidden="true"
        className="dy-feather-mask pointer-events-none absolute bottom-2 left-2 size-20"
      >
        <Image
          src={theme.flashcardsImage}
          alt="فلش‌کارت‌ها"
          fill
          sizes="80px"
          className="object-contain"
        />
      </div>
    </Card>
  );
}

export function MonthlyStatsWidget() {
  const sessions = usePanelStore((s) => s.state?.focusSessions ?? []);

  const { totalHoursLabel, bars } = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthSessions = sessions.filter((s) => s.completedAt.startsWith(ym));
    const totalMinutes = monthSessions.reduce((a, b) => a + b.minutes, 0);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const label =
      hours > 0
        ? `${toPersianDigits(hours)} ساعت${mins > 0 ? ` و ${toPersianDigits(mins)} دقیقه` : ""}`
        : `${toPersianDigits(mins)} دقیقه`;

    // 6-bucket recent breakdown
    const buckets = [0, 0, 0, 0, 0, 0];
    monthSessions.forEach((s, i) => {
      buckets[i % 6] = (buckets[i % 6] ?? 0) + s.minutes;
    });
    const maxB = Math.max(30, ...buckets);
    return {
      totalHoursLabel: label,
      bars: buckets.map((b) => Math.max(18, Math.round((b / maxB) * 100))),
    };
  }, [sessions]);

  return (
    <Card
      variant="glass"
      className="flex flex-col justify-between p-4"
      data-testid="widget-monthly-stats"
    >
      <div className="flex items-center gap-1.5">
        <CalendarDays className="size-4 text-primary" aria-hidden="true" />
        <h3 className="text-base font-extrabold">آمار مطالعه این ماه</h3>
      </div>

      <div className="mt-2 flex flex-1 items-end justify-between gap-3">
        <div className="flex flex-col items-start">
          <p className="text-xl font-extrabold md:text-2xl">{totalHoursLabel}</p>
          <span className="mt-1 text-xs font-bold text-emerald-500">
            {toPersianDigits(sessions.length)} جلسه ثبت‌شده
          </span>
        </div>

        <div dir="ltr" className="flex h-[68px] items-end gap-1.5">
          {bars.map((h, i) => (
            <div
              key={i}
              className="w-3 rounded-t-md bg-primary"
              style={{ height: `${h}%`, opacity: 0.4 + (i / 5) * 0.6 }}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}
