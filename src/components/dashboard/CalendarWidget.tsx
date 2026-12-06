"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePanelStore } from "@/core/storage/store";
import { formatJalaliMonthTitle, getJalaliMonthGrid, stepJalaliMonth } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export function CalendarWidget({ panel }: { panel: PanelType }) {
  const state = usePanelStore((s) => s.state);
  const [cursorMonth, setCursorMonth] = useState(() => new Date());
  const [selectedIso, setSelectedIso] = useState<string | null>(null);

  const cells = useMemo(() => getJalaliMonthGrid(cursorMonth, new Date()), [cursorMonth]);
  const monthTitle = useMemo(() => formatJalaliMonthTitle(cursorMonth), [cursorMonth]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, Array<{ id: string; title: string; kind: "task" | "event" }>>();
    if (!state) return map;
    for (const t of state.tasks) {
      if (!t.dueDate) continue;
      const arr = map.get(t.dueDate) ?? [];
      arr.push({ id: t.id, title: t.title, kind: "task" });
      map.set(t.dueDate, arr);
    }
    for (const ev of state.calendarEvents) {
      const arr = map.get(ev.date) ?? [];
      arr.push({ id: ev.id, title: ev.title, kind: "event" });
      map.set(ev.date, arr);
    }
    return map;
  }, [state]);

  return (
    <Card
      variant="glass"
      className="flex flex-col justify-between gap-2 p-4"
      data-testid="widget-calendar"
    >
      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="glass"
          size="icon-xs"
          aria-label="ماه قبل"
          onClick={() => setCursorMonth((d) => stepJalaliMonth(d, -1))}
        >
          <ChevronRight className="size-4" />
        </Button>
        <h3 className="text-base font-extrabold">{monthTitle}</h3>
        <Button
          type="button"
          variant="glass"
          size="icon-xs"
          aria-label="ماه بعد"
          onClick={() => setCursorMonth((d) => stepJalaliMonth(d, 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 rounded-full bg-background/40 py-1 text-center text-xs font-bold">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs font-medium">
        {cells.map((cell, idx) => {
          if (!cell.date || !cell.isoDate) {
            return <span key={`empty-${idx}`} className="h-7" />;
          }
          const dayItems = itemsByDate.get(cell.isoDate) ?? [];
          const isSelected = selectedIso === cell.isoDate;

          return (
            <Popover
              key={cell.isoDate}
              open={isSelected}
              onOpenChange={(open) => setSelectedIso(open ? cell.isoDate : null)}
            >
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`روز ${cell.dayNumberFa}`}
                  className={`relative mx-auto h-7 w-7 rounded-md p-0 text-xs ${
                    cell.isToday
                      ? "bg-primary font-extrabold text-primary-foreground shadow"
                      : "hover:bg-primary/15"
                  }`}
                >
                  <span>{cell.dayNumberFa}</span>
                  {dayItems.length > 0 && (
                    <span
                      className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-amber-400"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-60 p-3" dir="rtl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold">برنامه روز {cell.dayNumberFa}</span>
                  <Button asChild size="xs" variant="ghost">
                    <Link href={`/${panel}/calendar?date=${cell.isoDate}`}>
                      <Plus className="size-3" />
                      افزودن
                    </Link>
                  </Button>
                </div>
                {dayItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground">موردی برای این روز ثبت نشده.</p>
                ) : (
                  <ul className="flex flex-col gap-1 text-xs">
                    {dayItems.map((it) => (
                      <li key={it.id} className="truncate rounded bg-muted/60 px-2 py-1">
                        {it.kind === "task" ? "• کار: " : "• رویداد: "}
                        {it.title}
                      </li>
                    ))}
                  </ul>
                )}
              </PopoverContent>
            </Popover>
          );
        })}
      </div>
    </Card>
  );
}
