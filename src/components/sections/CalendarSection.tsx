"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import { useExport } from "./useExportHelper";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { CalendarEvent } from "@/core/storage/types";
import { toPersianDigits } from "@/core/utils/digits";
import {
  formatJalaliMonthTitle,
  formatJalaliShort,
  getJalaliMonthGrid,
  stepJalaliMonth,
  toIsoDateKey,
} from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";

const eventSchema = z.object({
  title: z.string().trim().min(1, "عنوان رویداد الزامی است").max(120),
  date: z.string().min(1, "تاریخ را انتخاب کن"),
  time: z.string().optional(),
  category: z.string().trim().min(1, "دسته‌بندی را وارد کن"),
  notes: z.string().optional(),
});

const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];

export function CalendarSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const [cursorMonth, setCursorMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => toIsoDateKey(new Date()));
  const [dialogOpen, setDialogOpen] = useState(false);

  const cells = useMemo(() => getJalaliMonthGrid(cursorMonth, new Date()), [cursorMonth]);
  const monthTitle = useMemo(() => formatJalaliMonthTitle(cursorMonth), [cursorMonth]);

  const form = useForm<z.infer<typeof eventSchema>>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: "",
      date: selectedDate,
      time: "۱۰:۰۰",
      category: "مطالعه",
      notes: "",
    },
  });

  function openAdd(dateIso: string) {
    form.reset({
      title: "",
      date: dateIso,
      time: "۱۰:۰۰",
      category: "مطالعه",
      notes: "",
    });
    setDialogOpen(true);
  }

  function onAddEvent(values: z.infer<typeof eventSchema>) {
    const nowIso = new Date().toISOString();
    const newEv: CalendarEvent = {
      id: crypto.randomUUID(),
      title: values.title,
      date: values.date,
      time: values.time,
      category: values.category,
      notes: values.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      calendarEvents: [newEv, ...prev.calendarEvents],
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "event_create",
          timestamp: nowIso,
          payload: { title: values.title, date: values.date },
        },
        ...prev.activityLog,
      ],
    }));
    notify.success("رویداد در تقویم ثبت شد");
    setDialogOpen(false);
  }

  function deleteEvent(id: string) {
    updateState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
    }));
    notify.info("رویداد حذف شد");
  }

  const dayEvents = useMemo(
    () => (state?.calendarEvents ?? []).filter((e) => e.date === selectedDate),
    [state?.calendarEvents, selectedDate]
  );
  const dayTasks = useMemo(
    () => (state?.tasks ?? []).filter((t) => t.dueDate === selectedDate),
    [state?.tasks, selectedDate]
  );

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="calendar"
        title="برنامه‌ریزی و تقویم"
        description="نمای ماهانه شمسی، زمان‌بندی کلاس‌ها، آزمون‌ها و کارهای روزانه"
        onExport={(fmt) => void exportSection("calendar", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => openAdd(selectedDate)}>
            <Plus className="size-4" />
            <span>رویداد جدید</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card variant="glass" className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <Button
              variant="glass"
              size="icon-sm"
              aria-label="ماه قبل"
              onClick={() => setCursorMonth((d) => stepJalaliMonth(d, -1))}
            >
              <ChevronRight className="size-4" />
            </Button>
            <h3 className="text-lg font-extrabold">{monthTitle}</h3>
            <Button
              variant="glass"
              size="icon-sm"
              aria-label="ماه بعد"
              onClick={() => setCursorMonth((d) => stepJalaliMonth(d, 1))}
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>

          <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted-foreground">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              if (!cell.isoDate) {
                return <div key={`e-${idx}`} className="h-14 rounded-xl bg-muted/15" />;
              }
              const evCount = (state?.calendarEvents ?? []).filter(
                (e) => e.date === cell.isoDate
              ).length;
              const taskCount = (state?.tasks ?? []).filter(
                (t) => t.dueDate === cell.isoDate
              ).length;
              const selected = selectedDate === cell.isoDate;

              return (
                <Button
                  key={cell.isoDate}
                  type="button"
                  variant={selected ? "gradient" : "glass"}
                  onClick={() => setSelectedDate(cell.isoDate!)}
                  className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl p-1 ${
                    cell.isToday && !selected ? "ring-2 ring-primary" : ""
                  }`}
                >
                  <span className="text-sm font-bold">{cell.dayNumberFa}</span>
                  {(evCount > 0 || taskCount > 0) && (
                    <span className="text-[10px] opacity-85">
                      {toPersianDigits(evCount + taskCount)} مورد
                    </span>
                  )}
                </Button>
              );
            })}
          </div>
        </Card>

        <Card variant="glass" className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-5 text-primary" />
              <h3 className="text-base font-extrabold">برنامه {formatJalaliShort(selectedDate)}</h3>
            </div>
            <Button size="xs" variant="outline" onClick={() => openAdd(selectedDate)}>
              <Plus className="size-3.5" />
              افزودن
            </Button>
          </div>

          {dayEvents.length === 0 && dayTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              هیچ رویداد یا تکلیفی برای این روز ثبت نشده است.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {dayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border/60 bg-background/40 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{ev.title}</span>
                      <Badge variant="secondary">{ev.category}</Badge>
                    </div>
                    {ev.time && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        ساعت: {toPersianDigits(ev.time)}
                      </p>
                    )}
                    {ev.notes && <p className="mt-1 text-xs">{ev.notes}</p>}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="حذف رویداد"
                    onClick={() => deleteEvent(ev.id)}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
              {dayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-border/50 bg-background/30 p-3 text-xs"
                >
                  <span className="font-semibold">تکلیف: {t.title}</span>
                  <Badge variant={t.status === "done" ? "default" : "outline"}>
                    {t.status === "done" ? "انجام‌شده" : "در انتظار"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle>ثبت رویداد جدید در تقویم</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onAddEvent)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="ev-title">عنوان رویداد</FieldLabel>
                  <Input id="ev-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <Controller
                control={form.control}
                name="date"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ev-date">تاریخ</FieldLabel>
                    <Input id="ev-date" type="date" dir="ltr" {...field} />
                    {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="time"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="ev-time">ساعت</FieldLabel>
                    <Input id="ev-time" placeholder="۱۰:۰۰" {...field} />
                  </Field>
                )}
              />
            </div>
            <Controller
              control={form.control}
              name="category"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="ev-cat">دسته‌بندی</FieldLabel>
                  <Input id="ev-cat" placeholder="کلاس / امتحان / مرور" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="notes"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="ev-notes">توضیحات</FieldLabel>
                  <Textarea id="ev-notes" rows={2} {...field} />
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ثبت رویداد
              </Button>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
