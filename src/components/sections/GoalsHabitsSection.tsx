"use client";

import React, { useMemo, useState } from "react";
import { Flame, Plus, Target, Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { StudyGoal, StudyHabit } from "@/core/storage/types";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliShort, toIsoDateKey } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

const goalSchema = z.object({
  title: z.string().trim().min(1, "عنوان هدف الزامی است"),
  target: z.coerce.number().min(1, "مقدار هدف حداقل ۱ است"),
  unit: z.string().trim().min(1, "واحد را وارد کن"),
});

export function computeHabitStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  const cursor = new Date();
  // Allow today or yesterday as start of active streak
  if (!set.has(toIsoDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(toIsoDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function GoalsHabitsSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const goals = usePanelStore((s) => s.state?.goals ?? []);
  const habits = usePanelStore((s) => s.state?.habits ?? []);
  const updateState = usePanelStore((s) => s.updateState);

  const [goalOpen, setGoalOpen] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState("");

  const form = useForm({
    resolver: zodResolver(goalSchema),
    defaultValues: { title: "", target: 10, unit: "بخش" },
  });

  const last7Days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(toIsoDateKey(d));
    }
    return arr;
  }, []);

  function addGoal(values: z.infer<typeof goalSchema>) {
    const nowIso = new Date().toISOString();
    const goal: StudyGoal = {
      id: crypto.randomUUID(),
      title: values.title,
      target: values.target,
      current: 0,
      unit: values.unit,
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      goals: [goal, ...prev.goals],
    }));
    notify.success("هدف جدید اضافه شد");
    setGoalOpen(false);
    form.reset({ title: "", target: 10, unit: "بخش" });
  }

  function stepGoal(id: string, delta: number) {
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              current: Math.min(g.target, Math.max(0, g.current + delta)),
              updatedAt: new Date().toISOString(),
            }
          : g
      ),
    }));
  }

  function deleteGoal(id: string) {
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }

  function addHabit() {
    const title = newHabitTitle.trim();
    if (!title) return;
    const h: StudyHabit = {
      id: crypto.randomUUID(),
      title,
      completedDates: [],
      updatedAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, habits: [h, ...prev.habits] }));
    setNewHabitTitle("");
    notify.success("عادت اضافه شد");
  }

  function toggleHabitDate(habitId: string, ymd: string) {
    updateState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(ymd);
        const completedDates = exists
          ? h.completedDates.filter((d) => d !== ymd)
          : [...h.completedDates, ymd];
        return { ...h, completedDates, updatedAt: new Date().toISOString() };
      }),
    }));
  }

  function deleteHabit(id: string) {
    updateState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="goals"
        title="اهداف و عادت‌ها"
        description="تعیین اهداف کمی مطالعه و پیگیری زنجیره عادت‌های روزانه"
        onExport={(fmt) => void exportSection("goals", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setGoalOpen(true)}>
            <Plus className="size-4" />
            <span>هدف جدید</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card variant="glass" className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Target className="size-5 text-primary" />
            <h3 className="text-base font-extrabold">اهداف تحصیلی</h3>
          </div>

          {goals.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">هنوز هدفی ثبت نشده.</p>
          ) : (
            goals.map((g) => {
              const pct = Math.round((g.current / Math.max(1, g.target)) * 100);
              return (
                <div
                  key={g.id}
                  className="rounded-xl border border-border/60 bg-background/35 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{g.title}</span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="حذف هدف"
                      onClick={() => deleteGoal(g.id)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                  <div className="my-2 flex items-center justify-between text-xs">
                    <span>
                      {toPersianDigits(g.current)} از {toPersianDigits(g.target)} {g.unit}
                    </span>
                    <span className="font-bold">{toPersianDigits(pct)}٪</span>
                  </div>
                  <div dir="ltr">
                    <Progress value={pct} className="h-2" />
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <Button size="xs" variant="outline" onClick={() => stepGoal(g.id, 1)}>
                      +۱ {g.unit}
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => stepGoal(g.id, -1)}>
                      -۱
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </Card>

        <Card variant="glass" className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2">
            <Flame className="size-5 text-amber-500" />
            <h3 className="text-base font-extrabold">ردیاب عادت‌های روزانه (۷ روز اخیر)</h3>
          </div>

          <div className="flex gap-2">
            <Input
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder="عنوان عادت جدید..."
            />
            <Button variant="gradient" size="sm" onClick={addHabit}>
              افزودن
            </Button>
          </div>

          {habits.map((h) => {
            const streak = computeHabitStreak(h.completedDates);
            return (
              <div key={h.id} className="rounded-xl border border-border/60 bg-background/35 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{h.title}</span>
                    <Badge variant="secondary">زنجیره: {toPersianDigits(streak)} روز</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="حذف عادت"
                    onClick={() => deleteHabit(h.id)}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {last7Days.map((ymd) => {
                    const checked = h.completedDates.includes(ymd);
                    return (
                      <div key={ymd} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">
                          {formatJalaliShort(ymd).slice(5)}
                        </span>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleHabitDate(h.id, ymd)}
                          aria-label={`${h.title} ${ymd}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </Card>
      </div>

      <Dialog open={goalOpen} onOpenChange={setGoalOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>هدف جدید</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(addGoal)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="g-title">عنوان</FieldLabel>
                  <Input id="g-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-2">
              <Controller
                control={form.control}
                name="target"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="g-target">مقدار هدف</FieldLabel>
                    <Input
                      id="g-target"
                      type="number"
                      dir="ltr"
                      value={String(field.value ?? "")}
                      onChange={(e) => field.onChange(e.target.value)}
                      onBlur={field.onBlur}
                      name={field.name}
                    />
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="g-unit">واحد</FieldLabel>
                    <Input id="g-unit" {...field} />
                  </Field>
                )}
              />
            </div>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ثبت
              </Button>
              <Button type="button" variant="outline" onClick={() => setGoalOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
