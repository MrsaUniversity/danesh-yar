"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { StudyTask, TaskPriority, TaskStatus } from "@/core/storage/types";
import { formatJalaliShort, toIsoDateKey } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

const taskSchema = z.object({
  title: z.string().trim().min(1, "عنوان تکلیف الزامی است").max(160),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["todo", "in_progress", "done"]),
  dueDate: z.string().optional(),
  tagsText: z.string().optional(),
  starred: z.boolean(),
});

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: "فوری",
  medium: "متوسط",
  low: "عادی",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "در انتظار",
  in_progress: "در حال انجام",
  done: "تکمیل‌شده",
};

export function TasksSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const tasks = usePanelStore((s) => s.state?.tasks ?? []);
  const updateState = usePanelStore((s) => s.updateState);

  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StudyTask | null>(null);

  const form = useForm<z.infer<typeof taskSchema>>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      status: "todo",
      dueDate: toIsoDateKey(new Date()),
      tagsText: "",
      starred: false,
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterStatus !== "all" && t.status !== filterStatus) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.tags.some((tg) => tg.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, filterStatus, search]);

  function openCreate() {
    setEditing(null);
    form.reset({
      title: "",
      description: "",
      priority: "medium",
      status: "todo",
      dueDate: toIsoDateKey(new Date()),
      tagsText: "",
      starred: false,
    });
    setDialogOpen(true);
  }

  function openEdit(t: StudyTask) {
    setEditing(t);
    form.reset({
      title: t.title,
      description: t.description ?? "",
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate ?? "",
      tagsText: t.tags.join("، "),
      starred: t.starred,
    });
    setDialogOpen(true);
  }

  function onSubmit(values: z.infer<typeof taskSchema>) {
    const nowIso = new Date().toISOString();
    const tags = (values.tagsText ?? "")
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (editing) {
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === editing.id
            ? {
                ...t,
                title: values.title,
                description: values.description,
                priority: values.priority,
                status: values.status,
                dueDate: values.dueDate || undefined,
                tags,
                starred: values.starred,
                completedAt: values.status === "done" ? t.completedAt || nowIso : undefined,
                updatedAt: nowIso,
              }
            : t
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
      notify.success("کار ویرایش شد");
    } else {
      const created: StudyTask = {
        id: crypto.randomUUID(),
        title: values.title,
        description: values.description,
        priority: values.priority,
        status: values.status,
        dueDate: values.dueDate || undefined,
        tags,
        starred: values.starred,
        order: tasks.length,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: values.status === "done" ? nowIso : undefined,
      };
      updateState((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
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
      notify.success("کار جدید ایجاد شد");
    }
    setDialogOpen(false);
  }

  function toggleDone(task: StudyTask) {
    const nowIso = new Date().toISOString();
    const nextDone = task.status !== "done";
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: nextDone ? "done" : "todo",
              completedAt: nextDone ? nowIso : undefined,
              updatedAt: nowIso,
            }
          : t
      ),
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: nextDone ? "task_complete" : "task_reopen",
          timestamp: nowIso,
          payload: { taskId: task.id, title: task.title },
        },
        ...prev.activityLog,
      ],
    }));
  }

  function toggleStar(id: string) {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, starred: !t.starred, updatedAt: new Date().toISOString() } : t
      ),
    }));
  }

  function deleteTask(id: string) {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    notify.info("کار حذف شد");
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="tasks"
        title="کارها و تکالیف"
        description="مدیریت کامل تکالیف درسی با اولویت‌بندی، سررسید شمسی و برچسب"
        onExport={(fmt) => void exportSection("tasks", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={openCreate}>
            <Plus className="size-4" />
            <span>افزودن کار جدید</span>
          </Button>
        }
      />

      <Card variant="glass" className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو در عنوان یا برچسب..."
          className="max-w-xs"
        />
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="وضعیت" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه وضعیت‌ها</SelectItem>
            <SelectItem value="todo">در انتظار</SelectItem>
            <SelectItem value="in_progress">در حال انجام</SelectItem>
            <SelectItem value="done">تکمیل‌شده</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <Card variant="glass" className="p-8 text-center">
          <p className="text-sm text-muted-foreground">هیچ کاری با این فیلتر یافت نشد.</p>
          <Button variant="gradient" size="sm" className="mx-auto mt-3" onClick={openCreate}>
            اولین کار را بساز
          </Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((task) => (
            <Card
              key={task.id}
              variant="glass"
              className="flex flex-row flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Checkbox
                  checked={task.status === "done"}
                  onCheckedChange={() => toggleDone(task)}
                  aria-label={`تکمیل ${task.title}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="ستاره‌دار"
                  onClick={() => toggleStar(task.id)}
                >
                  <Star
                    className={`size-4 ${
                      task.starred ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                    }`}
                  />
                </Button>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      task.status === "done" ? "line-through opacity-60" : ""
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{task.description}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Badge variant={task.priority === "high" ? "destructive" : "secondary"}>
                      {PRIORITY_LABELS[task.priority]}
                    </Badge>
                    <Badge variant="outline">{STATUS_LABELS[task.status]}</Badge>
                    {task.dueDate && (
                      <Badge variant="outline">سررسید: {formatJalaliShort(task.dueDate)}</Badge>
                    )}
                    {task.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="ویرایش"
                  onClick={() => openEdit(task)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="حذف"
                  onClick={() => deleteTask(task.id)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle>{editing ? "ویرایش کار" : "افزودن کار جدید"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="t-title">عنوان</FieldLabel>
                  <Input id="t-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="description"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="t-desc">توضیحات</FieldLabel>
                  <Textarea id="t-desc" rows={2} {...field} />
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <Controller
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>اولویت</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="high">فوری</SelectItem>
                        <SelectItem value="medium">متوسط</SelectItem>
                        <SelectItem value="low">عادی</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>وضعیت</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">در انتظار</SelectItem>
                        <SelectItem value="in_progress">در حال انجام</SelectItem>
                        <SelectItem value="done">تکمیل‌شده</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Controller
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="t-due">تاریخ سررسید</FieldLabel>
                    <Input id="t-due" type="date" dir="ltr" {...field} />
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="tagsText"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="t-tags">برچسب‌ها (با کاما)</FieldLabel>
                    <Input id="t-tags" placeholder="حقوق، پروژه" {...field} />
                  </Field>
                )}
              />
            </div>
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
    </div>
  );
}
