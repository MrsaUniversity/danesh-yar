"use client";

import React, { useState } from "react";
import { Bug, Code2, ExternalLink, Plus, Trash2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { CodingProject } from "@/core/storage/types";
import { useExport } from "./useExportHelper";

const projectSchema = z.object({
  title: z.string().trim().min(1, "نام پروژه الزامی است"),
  repoUrl: z.string().optional(),
  stackText: z.string().trim().min(1, "تکنولوژی‌ها را وارد کن"),
  status: z.enum(["planning", "active", "review", "done"]),
});

const STATUS_FA: Record<CodingProject["status"], string> = {
  planning: "طراحی",
  active: "در حال توسعه",
  review: "بازبینی کد",
  done: "تکمیل‌شده",
};

export function ProjectsSection() {
  const { notify, confirmDestructive } = useNotice();
  const { exportSection } = useExport();
  const projects = usePanelStore((s) => s.state?.codingProjects ?? []);
  const updateState = usePanelStore((s) => s.updateState);
  const [open, setOpen] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [bugInputs, setBugInputs] = useState<Record<string, string>>({});

  const form = useForm<z.infer<typeof projectSchema>>({
    resolver: zodResolver(projectSchema),
    defaultValues: { title: "", repoUrl: "", stackText: "TypeScript, Next.js", status: "active" },
  });

  function onAdd(values: z.infer<typeof projectSchema>) {
    const nowIso = new Date().toISOString();
    const project: CodingProject = {
      id: crypto.randomUUID(),
      title: values.title,
      repoUrl: values.repoUrl || undefined,
      stack: values.stackText
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      status: values.status,
      milestones: [],
      bugs: [],
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      codingProjects: [project, ...prev.codingProjects],
    }));
    notify.success("پروژه جدید ثبت شد");
    setOpen(false);
    form.reset();
  }

  function addMilestone(projectId: string) {
    const title = (milestoneInputs[projectId] || "").trim();
    if (!title) return;
    updateState((prev) => ({
      ...prev,
      codingProjects: prev.codingProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              milestones: [...p.milestones, { id: crypto.randomUUID(), title, done: false }],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
    setMilestoneInputs((m) => ({ ...m, [projectId]: "" }));
  }

  function toggleMilestone(projectId: string, milestoneId: string) {
    updateState((prev) => ({
      ...prev,
      codingProjects: prev.codingProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              milestones: p.milestones.map((m) =>
                m.id === milestoneId ? { ...m, done: !m.done } : m
              ),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  }

  function addBug(projectId: string) {
    const title = (bugInputs[projectId] || "").trim();
    if (!title) return;
    updateState((prev) => ({
      ...prev,
      codingProjects: prev.codingProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              bugs: [
                ...p.bugs,
                { id: crypto.randomUUID(), title, severity: "med", resolved: false },
              ],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
    setBugInputs((b) => ({ ...b, [projectId]: "" }));
  }

  function toggleBug(projectId: string, bugId: string) {
    updateState((prev) => ({
      ...prev,
      codingProjects: prev.codingProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              bugs: p.bugs.map((b) => (b.id === bugId ? { ...b, resolved: !b.resolved } : b)),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  }

  function deleteProject(p: CodingProject) {
    confirmDestructive({
      title: `حذف پروژه «${p.title}»`,
      description: "تمام مایلستون‌ها و لیست باگ‌های این پروژه حذف خواهند شد.",
      onConfirm: () => {
        updateState((prev) => ({
          ...prev,
          codingProjects: prev.codingProjects.filter((x) => x.id !== p.id),
        }));
        notify.info("پروژه حذف شد");
      },
    });
  }

  return (
    <div>
      <SectionHeader
        panel="boy"
        sectionId="special"
        title="پروژه‌های برنامه‌نویسی"
        description="مدیریت مخازن کد، استک فنی، مایلستون‌ها و باگ‌تراکر پروژه‌ها"
        onExport={(fmt) => void exportSection("projects", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            <span>پروژه جدید</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {projects.map((p) => (
          <Card key={p.id} variant="glass" className="flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Code2 className="size-5 text-primary" />
                  <h3 className="text-base font-extrabold">{p.title}</h3>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge>{STATUS_FA[p.status]}</Badge>
                  {p.stack.map((tech) => (
                    <Badge key={tech} variant="secondary" dir="ltr">
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {p.repoUrl && (
                  <Button asChild variant="outline" size="icon-xs" aria-label="لینک مخزن">
                    <a href={p.repoUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="حذف پروژه"
                  onClick={() => deleteProject(p)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </div>

            {/* Milestones */}
            <div className="rounded-xl border border-border/50 bg-background/30 p-3">
              <p className="mb-2 text-xs font-extrabold">مایلستون‌ها</p>
              <div className="flex flex-col gap-1.5">
                {p.milestones.map((m) => (
                  <Label key={m.id} className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={m.done}
                      onCheckedChange={() => toggleMilestone(p.id, m.id)}
                    />
                    <span className={m.done ? "line-through opacity-60" : ""}>{m.title}</span>
                  </Label>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={milestoneInputs[p.id] ?? ""}
                  onChange={(e) =>
                    setMilestoneInputs((prev) => ({ ...prev, [p.id]: e.target.value }))
                  }
                  placeholder="افزودن مایلستون..."
                  className="h-8 text-xs"
                />
                <Button size="xs" variant="outline" onClick={() => addMilestone(p.id)}>
                  افزودن
                </Button>
              </div>
            </div>

            {/* Bugs */}
            <div className="rounded-xl border border-border/50 bg-background/30 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
                <Bug className="size-3.5 text-destructive" />
                باگ‌ها و Issues
              </p>
              <div className="flex flex-col gap-1.5">
                {p.bugs.map((b) => (
                  <Label key={b.id} className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox checked={b.resolved} onCheckedChange={() => toggleBug(p.id, b.id)} />
                    <span className={b.resolved ? "line-through opacity-60" : ""}>{b.title}</span>
                  </Label>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={bugInputs[p.id] ?? ""}
                  onChange={(e) => setBugInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder="ثبت باگ جدید..."
                  className="h-8 text-xs"
                />
                <Button size="xs" variant="outline" onClick={() => addBug(p.id)}>
                  ثبت
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>پروژه برنامه‌نویسی جدید</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onAdd)} className="flex flex-col gap-3">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="p-title">عنوان پروژه</FieldLabel>
                  <Input id="p-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="repoUrl"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="p-repo">آدرس مخزن Git (اختیاری)</FieldLabel>
                  <Input id="p-repo" dir="ltr" placeholder="https://github.com/..." {...field} />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="stackText"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="p-stack">استک فنی (با کاما)</FieldLabel>
                  <Input id="p-stack" dir="ltr" {...field} />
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
                      <SelectItem value="planning">طراحی</SelectItem>
                      <SelectItem value="active">در حال توسعه</SelectItem>
                      <SelectItem value="review">بازبینی کد</SelectItem>
                      <SelectItem value="done">تکمیل‌شده</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ایجاد
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
