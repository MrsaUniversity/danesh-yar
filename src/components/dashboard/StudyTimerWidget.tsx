"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Clock, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { getThemeConfig, type PanelType } from "@/themes";

export function StudyTimerWidget({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const theme = getThemeConfig(panel);
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const defaultMinutes = state?.settings.pomodoroMinutes ?? 25;
  const [totalMinutes, setTotalMinutes] = useState(defaultMinutes);
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState("45");

  const completeSession = useCallback(
    (minutesCompleted: number) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => ({
        ...prev,
        focusSessions: [
          {
            id: crypto.randomUUID(),
            minutes: minutesCompleted,
            mode:
              minutesCompleted === 25 ? "pomodoro" : minutesCompleted === 50 ? "deep" : "custom",
            completedAt: nowIso,
          },
          ...prev.focusSessions,
        ],
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: "timer_complete",
            timestamp: nowIso,
            payload: { minutes: minutesCompleted },
          },
          ...prev.activityLog,
        ],
      }));
      notify.success(`آفرین! جلسه ${toPersianDigits(minutesCompleted)} دقیقه‌ای ثبت شد.`);
    },
    [notify, updateState]
  );

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          completeSession(totalMinutes);
          return totalMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, totalMinutes, completeSession]);

  function applyPreset(mins: number) {
    setRunning(false);
    setTotalMinutes(mins);
    setSecondsLeft(mins * 60);
  }

  function applyCustom() {
    const parsed = Math.min(180, Math.max(1, Math.round(Number(customInput) || 30)));
    applyPreset(parsed);
    setCustomOpen(false);
  }

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const totalSec = Math.max(1, totalMinutes * 60);
  const progressRatio = (totalSec - secondsLeft) / totalSec;
  const circumference = 389.5;
  const dashOffset = circumference * (1 - progressRatio);

  return (
    <>
      <Card
        variant="glass"
        className="relative flex flex-col items-center justify-between overflow-hidden p-4"
        data-testid="widget-timer"
      >
        <div className="relative z-10 flex w-full items-center justify-center gap-1.5">
          <Clock className="size-4 text-primary" aria-hidden="true" />
          <h3 className="text-base font-extrabold">تایمر مطالعه</h3>
        </div>

        <div
          aria-hidden="true"
          className="dy-feather-mask pointer-events-none absolute bottom-10 left-1 h-24 w-16"
        >
          <Image
            src={theme.timerMascotImage}
            alt={theme.timerMascotAlt}
            fill
            sizes="64px"
            className="object-contain"
          />
        </div>

        {/* Circular Dial */}
        <div className="relative flex size-[128px] items-center justify-center rounded-full shadow-[0_0_24px_rgba(0,0,0,0.12)]">
          <svg
            className="absolute inset-0 size-full -rotate-90"
            viewBox="0 0 140 140"
            aria-hidden="true"
          >
            <circle
              cx="70"
              cy="70"
              r="62"
              fill="transparent"
              stroke="currentColor"
              className="text-primary/20"
              strokeWidth="10"
            />
            <circle
              cx="70"
              cy="70"
              r="62"
              fill="none"
              stroke="currentColor"
              className="text-primary transition-all duration-300"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="relative z-10 flex flex-col items-center justify-center">
            <span dir="ltr" className="font-mono text-2xl font-extrabold tabular-nums">
              {mins}:{secs}
            </span>
            <div className="mt-1.5 flex items-center gap-1">
              <Button
                type="button"
                variant="gradient"
                size="icon-xs"
                onClick={() => setRunning((r) => !r)}
                aria-label={running ? "توقف تایمر" : "شروع تایمر"}
                className="size-8 rounded-full"
              >
                {running ? <Pause className="size-4" /> : <Play className="size-4" />}
              </Button>
              <Button
                type="button"
                variant="glass"
                size="icon-xs"
                onClick={() => applyPreset(totalMinutes)}
                aria-label="بازنشانی تایمر"
                className="size-7 rounded-full"
              >
                <RotateCcw className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Preset Pills */}
        <div className="relative z-10 flex w-full items-center justify-center gap-1.5">
          <Button
            type="button"
            variant="glass"
            size="xs"
            onClick={() => applyPreset(25)}
            className="text-xs font-bold"
          >
            ۲۵ دقیقه
          </Button>
          <Button
            type="button"
            variant="glass"
            size="xs"
            onClick={() => applyPreset(50)}
            className="text-xs font-bold"
          >
            ۵۰ دقیقه
          </Button>
          <Button
            type="button"
            variant="glass"
            size="xs"
            onClick={() => setCustomOpen(true)}
            className="text-xs font-bold"
          >
            سفارشی
          </Button>
        </div>
      </Card>

      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent dir="rtl" className="sm:max-w-xs">
          <DialogHeader className="text-right">
            <DialogTitle>زمان سفارشی تایمر</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="custom-timer-mins">مدت زمان (دقیقه)</Label>
            <Input
              id="custom-timer-mins"
              type="number"
              min={1}
              max={180}
              dir="ltr"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="button" variant="gradient" onClick={applyCustom}>
              تنظیم
            </Button>
            <Button type="button" variant="outline" onClick={() => setCustomOpen(false)}>
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
