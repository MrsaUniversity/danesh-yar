"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { getCountdownBreakdown } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType } from "@/themes";

const countdownSchema = z.object({
  title: z.string().trim().min(1, "عنوان را وارد کن").max(80),
  targetDate: z.string().min(1, "تاریخ هدف را انتخاب کن"),
});

export function ExamCountdownWidget({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const theme = getThemeConfig(panel);
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const exam = state?.examCountdown ?? {
    title: theme.defaultExamTitle,
    targetIso: new Date(Date.now() + 21 * 86400_000).toISOString(),
    createdAtIso: new Date().toISOString(),
  };

  const breakdown = getCountdownBreakdown(exam.targetIso, exam.createdAtIso, nowMs);

  const form = useForm<z.infer<typeof countdownSchema>>({
    resolver: zodResolver(countdownSchema),
    defaultValues: {
      title: exam.title,
      targetDate: exam.targetIso.slice(0, 10),
    },
  });

  function openEdit() {
    form.reset({
      title: exam.title,
      targetDate: exam.targetIso.slice(0, 10),
    });
    setEditOpen(true);
  }

  function onSave(values: z.infer<typeof countdownSchema>) {
    const nextIso = new Date(`${values.targetDate}T09:00:00`).toISOString();
    updateState((prev) => ({
      ...prev,
      examCountdown: {
        title: values.title,
        targetIso: nextIso,
        createdAtIso: prev.examCountdown.createdAtIso || new Date().toISOString(),
      },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "exam_countdown_update",
          timestamp: new Date().toISOString(),
          payload: { title: values.title, targetDate: values.targetDate },
        },
        ...prev.activityLog,
      ],
    }));
    notify.success("شمارش معکوس امتحان به‌روزرسانی شد");
    setEditOpen(false);
  }

  const hh = String(breakdown.hours).padStart(2, "0");
  const mm = String(breakdown.minutes).padStart(2, "0");

  return (
    <>
      <Card
        variant="glass"
        className="relative flex flex-col items-center justify-between overflow-hidden p-4 text-center"
        data-testid="widget-countdown"
      >
        <div
          aria-hidden="true"
          className="dy-feather-mask pointer-events-none absolute top-1 right-1 size-14"
        >
          <Image
            src={theme.gradCapImage}
            alt="کلاه فارغ‌التحصیلی"
            fill
            sizes="56px"
            className="object-contain"
          />
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="ویرایش تاریخ امتحان"
          onClick={openEdit}
          className="absolute top-2 left-2 z-20"
        >
          <Pencil className="size-3.5" />
        </Button>

        <h3 className="relative z-10 mt-0.5 text-base font-extrabold">{exam.title}</h3>

        <div className="relative z-10 my-1">
          <p className="text-4xl leading-none font-extrabold md:text-[42px]">
            {breakdown.isPast ? "امروز!" : `${toPersianDigits(breakdown.days)} روز`}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {toPersianDigits(hh)} ساعت {toPersianDigits(mm)} دقیقه
          </p>
        </div>

        <div dir="ltr" className="relative z-10 w-full">
          <Progress value={breakdown.progressPercent} className="h-2" />
        </div>
      </Card>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>ویرایش شمارش معکوس امتحان</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSave)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exam-title">عنوان</FieldLabel>
                  <Input id="exam-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="targetDate"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exam-date">تاریخ امتحان (میلادی)</FieldLabel>
                  <Input id="exam-date" type="date" dir="ltr" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ذخیره
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
