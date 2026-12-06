"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliDateTime, toIsoDateKey } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

export function TimerSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const sessions = state?.focusSessions ?? [];

  const defaultMins = state?.settings.pomodoroMinutes ?? 25;
  const [minutes, setMinutes] = useState(defaultMins);
  const [secondsLeft, setSecondsLeft] = useState(defaultMins * 60);
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState("");
  const [customMins, setCustomMins] = useState("45");

  const logCompleted = useCallback(
    (mins: number, sessionLabel: string) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => ({
        ...prev,
        focusSessions: [
          {
            id: crypto.randomUUID(),
            minutes: mins,
            mode: mins === 25 ? "pomodoro" : mins === 50 ? "deep" : "custom",
            label: sessionLabel || undefined,
            completedAt: nowIso,
          },
          ...prev.focusSessions,
        ],
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: "timer_complete",
            timestamp: nowIso,
            payload: { minutes: mins, label: sessionLabel },
          },
          ...prev.activityLog,
        ],
      }));
      notify.success(`جلسه ${toPersianDigits(mins)} دقیقه‌ای ثبت شد!`);
    },
    [notify, updateState]
  );

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          logCompleted(minutes, label);
          return minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, minutes, label, logCompleted]);

  function selectDuration(m: number) {
    setRunning(false);
    setMinutes(m);
    setSecondsLeft(m * 60);
  }

  const todayYmd = toIsoDateKey(new Date());
  const todayMins = sessions
    .filter((s) => s.completedAt.slice(0, 10) === todayYmd)
    .reduce((a, b) => a + b.minutes, 0);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="timer"
        title="تمرکز و تایمر"
        description="تایمر پومودورو و تمرکز عمیق به همراه تاریخچه کامل جلسات"
        onExport={(fmt) => void exportSection("timer", fmt)}
      />

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <Card variant="glass" className="flex flex-col items-center gap-4 p-6 text-center">
          <div className="flex items-center gap-2">
            <Timer className="size-5 text-primary" />
            <h3 className="text-base font-extrabold">جلسه تمرکز</h3>
          </div>

          <div dir="ltr" className="my-2 font-mono text-5xl font-extrabold tabular-nums">
            {mm}:{ss}
          </div>

          <div className="w-full">
            <Label htmlFor="focus-label" className="mb-1 block text-right text-xs font-bold">
              موضوع این جلسه (اختیاری)
            </Label>
            <Input
              id="focus-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="مثلاً: مرور فصل دوم..."
            />
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="glass" size="xs" onClick={() => selectDuration(25)}>
              ۲۵ دقیقه
            </Button>
            <Button variant="glass" size="xs" onClick={() => selectDuration(50)}>
              ۵۰ دقیقه
            </Button>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min={1}
                max={180}
                dir="ltr"
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                className="h-7 w-16 text-xs"
                aria-label="دقیقه سفارشی"
              />
              <Button
                variant="outline"
                size="xs"
                onClick={() => selectDuration(Math.min(180, Math.max(1, Number(customMins) || 30)))}
              >
                تنظیم
              </Button>
            </div>
          </div>

          <div className="flex w-full gap-2 pt-2">
            <Button
              variant="gradient"
              className="flex-1 gap-2"
              onClick={() => setRunning((r) => !r)}
            >
              {running ? <Pause className="size-4" /> : <Play className="size-4" />}
              <span>{running ? "توقف" : "شروع"}</span>
            </Button>
            <Button variant="outline" onClick={() => selectDuration(minutes)} aria-label="بازنشانی">
              <RotateCcw className="size-4" />
            </Button>
          </div>

          <div className="w-full rounded-xl bg-background/35 p-3 text-xs">
            مطالعه امروز: <strong>{toPersianDigits(todayMins)} دقیقه</strong> از هدف{" "}
            {toPersianDigits(state?.settings.dailyStudyGoalMinutes ?? 120)} دقیقه
          </div>
        </Card>

        <Card variant="glass" className="p-5">
          <h3 className="mb-3 text-base font-extrabold">تاریخچه جلسات تمرکز</h3>
          {sessions.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              هنوز جلسه‌ای ثبت نشده است.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">موضوع</TableHead>
                  <TableHead className="text-right">مدت</TableHead>
                  <TableHead className="text-right">حالت</TableHead>
                  <TableHead className="text-right">زمان ثبت</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.slice(0, 20).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-semibold">{s.label || "جلسه مطالعه"}</TableCell>
                    <TableCell>{toPersianDigits(s.minutes)} دقیقه</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {s.mode === "pomodoro" ? "پومودورو" : s.mode === "deep" ? "عمیق" : "سفارشی"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatJalaliDateTime(s.completedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
