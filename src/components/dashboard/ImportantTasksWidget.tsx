"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, MoreVertical, Pencil, Plus, Star, Trash2 } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { StudyTask } from "@/core/storage/types";

const quickTaskSchema = z.object({
  title: z.string().trim().min(1, "عنوان کار الزامی است").max(120),
});

export function ImportantTasksWidget() {
  const { notify } = useNotice();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);

  const form = useForm<z.infer<typeof quickTaskSchema>>({
    resolver: zodResolver(quickTaskSchema),
    defaultValues: { title: "" },
  });

  const importantTasks = useMemo(() => {
    if (!state) return [];
    return [...state.tasks]
      .filter((t) => t.starred || t.priority === "high")
      .sort((a, b) => Number(b.starred) - Number(a.starred) || a.order - b.order)
      .slice(0, 4);
  }, [state]);

  function openAdd() {
    setEditingTask(null);
    form.reset({ title: "" });
    setDialogOpen(true);
  }

  function openEdit(task: StudyTask) {
    setEditingTask(task);
    form.reset({ title: task.title });
    setDialogOpen(true);
  }

  function handleSave(values: z.infer<typeof quickTaskSchema>) {
    const nowIso = new Date().toISOString();
    if (editingTask) {
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === editingTask.id ? { ...t, title: values.title, updatedAt: nowIso } : t
        ),
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: "task_update",
            timestamp: nowIso,
            payload: { title: values.title },
          },
          ...prev.activityLog,
        ],
      }));
      notify.success("کار مهم ویرایش شد");
    } else {
      const newTask: StudyTask = {
        id: crypto.randomUUID(),
        title: values.title,
        priority: "high",
        status: "todo",
        tags: ["مهم"],
        starred: true,
        order: state?.tasks.length ?? 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      updateState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: "task_create",
            timestamp: nowIso,
            payload: { title: values.title },
          },
          ...prev.activityLog,
        ],
      }));
      notify.success("کار مهم اضافه شد");
    }
    setDialogOpen(false);
  }

  function toggleStar(id: string) {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, starred: !t.starred, updatedAt: new Date().toISOString() } : t
      ),
    }));
  }

  function moveTask(id: string, delta: -1 | 1) {
    updateState((prev) => {
      const sorted = [...prev.tasks].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((t) => t.id === id);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return prev;
      const tmp = sorted[idx]!;
      sorted[idx] = sorted[targetIdx]!;
      sorted[targetIdx] = tmp;
      const reordered = sorted.map((t, i) => ({ ...t, order: i }));
      return { ...prev, tasks: reordered };
    });
  }

  function deleteTask(id: string) {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    notify.info("کار حذف شد");
  }

  return (
    <>
      <Card
        variant="glass"
        className="flex flex-col justify-between gap-2 p-4"
        data-testid="widget-important-tasks"
      >
        <div className="flex items-center justify-between rounded-xl border-b border-border/50 bg-background/25 px-2.5 py-1.5">
          <h3 className="text-base font-extrabold">لیست کارهای مهم</h3>
          <Button type="button" variant="glass" size="xs" onClick={openAdd} className="gap-1">
            <Plus className="size-3.5" />
            <span>افزودن کار</span>
          </Button>
        </div>

        {importantTasks.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            کار مهمی ثبت نشده. یکی اضافه کن!
          </p>
        ) : (
          <ul className="flex flex-1 flex-col justify-center divide-y divide-border/40">
            {importantTasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="ستاره‌دار کردن"
                    onClick={() => toggleStar(task.id)}
                    className="size-6 shrink-0"
                  >
                    <Star
                      className={`size-4 ${
                        task.starred ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                      }`}
                    />
                  </Button>
                  <span className="truncate text-sm font-semibold">{task.title}</span>
                </div>

                <DropdownMenu dir="rtl">
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label="گزینه‌های کار">
                      <MoreVertical className="size-4 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEdit(task)} className="gap-2">
                      <Pencil className="size-3.5" />
                      <span>ویرایش</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => moveTask(task.id, -1)} className="gap-2">
                      <ArrowUp className="size-3.5" />
                      <span>انتقال به بالا</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => moveTask(task.id, 1)} className="gap-2">
                      <ArrowDown className="size-3.5" />
                      <span>انتقال به پایین</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => deleteTask(task.id)}
                      className="gap-2 text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <span>حذف</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>{editingTask ? "ویرایش کار مهم" : "افزودن کار مهم"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSave)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="imp-task-title">عنوان کار</FieldLabel>
                  <Input id="imp-task-title" placeholder="مثلاً: مرور فصل اول..." {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ذخیره
              </Button>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
