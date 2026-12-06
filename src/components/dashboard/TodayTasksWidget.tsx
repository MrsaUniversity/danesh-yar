"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { toIsoDateKey } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";

export function TodayTasksWidget({ panel }: { panel: PanelType }) {
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const todayYmd = toIsoDateKey(new Date());

  const todayTasks = useMemo(() => {
    if (!state) return [];
    const dueToday = state.tasks.filter((t) => t.dueDate === todayYmd);
    if (dueToday.length > 0) return dueToday.slice(0, 4);
    return state.tasks.filter((t) => t.status !== "done").slice(0, 4);
  }, [state, todayYmd]);

  const remainingCount = useMemo(
    () => (state ? state.tasks.filter((t) => t.status !== "done").length : 0),
    [state]
  );

  function toggleTask(taskId: string) {
    updateState((prev) => {
      const nowIso = new Date().toISOString();
      let completedTitle = "";
      let nowDone = false;
      const tasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        nowDone = t.status !== "done";
        completedTitle = t.title;
        return {
          ...t,
          status: nowDone ? ("done" as const) : ("todo" as const),
          completedAt: nowDone ? nowIso : undefined,
          updatedAt: nowIso,
        };
      });
      return {
        ...prev,
        tasks,
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: nowDone ? "task_complete" : "task_reopen",
            timestamp: nowIso,
            payload: { taskId, title: completedTitle },
          },
          ...prev.activityLog,
        ],
      };
    });
  }

  return (
    <Card
      variant="glass"
      className="flex min-w-0 flex-col justify-between gap-2 overflow-hidden p-4"
      data-testid="widget-today-tasks"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border-b border-border/50 bg-background/25 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="h-4 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <h3 className="truncate text-sm font-extrabold sm:text-base">کارهای امروز</h3>
          <span
            className="flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
            style={{ backgroundColor: "var(--dy-badge-bg)", color: "var(--dy-badge-fg)" }}
          >
            {toPersianDigits(remainingCount)}
          </span>
        </div>
        <Link
          href={`/${panel}/tasks`}
          className="shrink-0 whitespace-nowrap text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          مشاهده همه ←
        </Link>
      </div>

      {todayTasks.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          کاری برای امروز ثبت نشده است.
        </p>
      ) : (
        <ul className="flex flex-1 flex-col justify-center divide-y divide-border/40">
          {todayTasks.map((t) => {
            const done = t.status === "done";
            return (
              <li key={t.id} className="py-1.5">
                <Label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                  <Checkbox
                    checked={done}
                    onCheckedChange={() => toggleTask(t.id)}
                    aria-label={t.title}
                  />
                  <span className={done ? "line-through opacity-60" : ""}>{t.title}</span>
                </Label>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
