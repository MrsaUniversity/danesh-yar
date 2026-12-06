"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { CourseItem } from "@/core/storage/types";
import { toPersianDigits } from "@/core/utils/digits";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

const courseSchema = z.object({
  title: z.string().trim().min(1, "عنوان درس الزامی است"),
  code: z.string().optional(),
  instructor: z.string().optional(),
});

const resourceSchema = z.object({
  title: z.string().trim().min(1, "عنوان منبع الزامی است"),
  url: z.string().trim().url("آدرس معتبر وارد کن (با https://)"),
});

export function CoursesSection({
  panel,
  activeModule,
  renderGirlModule,
}: {
  panel: PanelType;
  activeModule?: string | null;
  renderGirlModule?: (slug: "trade-law" | "oil-disputes") => React.ReactNode;
}) {
  const { notify, confirmDestructive } = useNotice();
  const { exportSection } = useExport();
  const courses = usePanelStore((s) => s.state?.courses ?? []);
  const updateState = usePanelStore((s) => s.updateState);

  const [courseDialogOpen, setCourseDialogOpen] = useState(false);
  const [resourceTargetId, setResourceTargetId] = useState<string | null>(null);

  const courseForm = useForm<z.infer<typeof courseSchema>>({
    resolver: zodResolver(courseSchema),
    defaultValues: { title: "", code: "", instructor: "" },
  });

  const resourceForm = useForm<z.infer<typeof resourceSchema>>({
    resolver: zodResolver(resourceSchema),
    defaultValues: { title: "", url: "https://" },
  });

  if (panel === "girl" && (activeModule === "trade-law" || activeModule === "oil-disputes")) {
    return (
      <div>
        <div className="mb-3 flex items-center justify-between">
          <Button asChild variant="glass" size="sm">
            <Link href="/girl/courses">← بازگشت به فهرست درس‌ها</Link>
          </Button>
        </div>
        {renderGirlModule ? (
          renderGirlModule(activeModule)
        ) : (
          <Card variant="glass" className="p-6 text-center text-sm">
            در حال آماده‌سازی ماژول درسی...
          </Card>
        )}
      </div>
    );
  }

  function addCourse(values: z.infer<typeof courseSchema>) {
    const nowIso = new Date().toISOString();
    const item: CourseItem = {
      id: crypto.randomUUID(),
      title: values.title,
      code: values.code,
      instructor: values.instructor,
      progress: 0,
      resources: [],
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      courses: [...prev.courses, item],
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "course_create",
          timestamp: nowIso,
          payload: { title: values.title },
        },
        ...prev.activityLog,
      ],
    }));
    notify.success("درس جدید اضافه شد");
    setCourseDialogOpen(false);
    courseForm.reset();
  }

  function updateProgress(id: string, progress: number) {
    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === id ? { ...c, progress, updatedAt: new Date().toISOString() } : c
      ),
    }));
  }

  function addResource(values: z.infer<typeof resourceSchema>) {
    if (!resourceTargetId) return;
    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === resourceTargetId
          ? {
              ...c,
              resources: [
                ...c.resources,
                { id: crypto.randomUUID(), title: values.title, url: values.url, kind: "link" },
              ],
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
    }));
    notify.success("منبع اضافه شد");
    setResourceTargetId(null);
    resourceForm.reset({ title: "", url: "https://" });
  }

  function deleteCourse(course: CourseItem) {
    confirmDestructive({
      title: `حذف درس «${course.title}»`,
      description: "این درس و منابع مرتبط با آن حذف خواهند شد.",
      onConfirm: () => {
        updateState((prev) => ({
          ...prev,
          courses: prev.courses.filter((c) => c.id !== course.id),
        }));
        notify.info("درس حذف شد");
      },
    });
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="courses"
        title="درس‌ها و منابع من"
        description={
          panel === "girl"
            ? "دروس حقوق تجارت بین‌الملل، مقاله حل‌وفصل اختلافات نفتی و منابع شخصی"
            : "دروس مهندسی نرم‌افزار، پیشرفت مطالعه و پیوند منابع فنی"
        }
        onExport={(fmt) => void exportSection("courses", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setCourseDialogOpen(true)}>
            <Plus className="size-4" />
            <span>درس جدید</span>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {courses.map((course) => (
          <Card key={course.id} variant="glass" className="flex flex-col justify-between gap-4 p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="size-5 text-primary" />
                    <h3 className="text-base font-extrabold">{course.title}</h3>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {course.code && <Badge variant="secondary">{course.code}</Badge>}
                    {course.isIntegrated && <Badge>سامانه تعاملی ویژه</Badge>}
                  </div>
                </div>
                {!course.isIntegrated && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="حذف درس"
                    onClick={() => deleteCourse(course)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                )}
              </div>

              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span>میزان پیشرفت</span>
                  <span className="font-bold">{toPersianDigits(course.progress)}٪</span>
                </div>
                <Progress value={course.progress} className="mb-2 h-2" />
                <Slider
                  value={[course.progress]}
                  min={0}
                  max={100}
                  step={5}
                  onValueChange={(val) => updateProgress(course.id, val[0] ?? 0)}
                />
              </div>

              {course.resources.length > 0 && (
                <div className="mt-4 flex flex-col gap-1.5">
                  <p className="text-xs font-bold text-muted-foreground">منابع و پیوندها:</p>
                  {course.resources.map((r) => (
                    <a
                      key={r.id}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-lg bg-background/40 px-2.5 py-1.5 text-xs hover:bg-background/60"
                    >
                      <span className="flex items-center gap-1.5 font-medium">
                        <Link2 className="size-3.5 text-primary" />
                        {r.title}
                      </span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setResourceTargetId(course.id)}
              >
                <Plus className="size-3.5" />
                افزودن منبع
              </Button>

              {panel === "girl" && course.moduleSlug && (
                <Button asChild variant="gradient" size="sm">
                  <Link href={`/girl/courses?module=${course.moduleSlug}`}>
                    باز کردن سامانه مطالعه ←
                  </Link>
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>افزودن درس جدید</DialogTitle>
          </DialogHeader>
          <form onSubmit={courseForm.handleSubmit(addCourse)} className="flex flex-col gap-3">
            <Controller
              control={courseForm.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="c-title">عنوان درس</FieldLabel>
                  <Input id="c-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={courseForm.control}
              name="code"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="c-code">کد درس (اختیاری)</FieldLabel>
                  <Input id="c-code" dir="ltr" {...field} />
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ایجاد
              </Button>
              <Button type="button" variant="outline" onClick={() => setCourseDialogOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(resourceTargetId)}
        onOpenChange={(open) => !open && setResourceTargetId(null)}
      >
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>افزودن منبع درسی</DialogTitle>
          </DialogHeader>
          <form onSubmit={resourceForm.handleSubmit(addResource)} className="flex flex-col gap-3">
            <Controller
              control={resourceForm.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="r-title">عنوان منبع</FieldLabel>
                  <Input id="r-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={resourceForm.control}
              name="url"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="r-url">لینک منبع</FieldLabel>
                  <Input id="r-url" dir="ltr" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ذخیره
              </Button>
              <Button type="button" variant="outline" onClick={() => setResourceTargetId(null)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
