"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, Plus, Scale, Trash2 } from "lucide-react";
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
import type { ResearchItem } from "@/core/storage/types";
import { formatJalaliShort } from "@/core/utils/jalali";
import { useExport } from "./useExportHelper";

const researchSchema = z.object({
  title: z.string().trim().min(1, "عنوان مقاله الزامی است"),
  authors: z.string().trim().min(1, "نام نویسنده الزامی است"),
  year: z.string().trim().min(1, "سال انتشار الزامی است"),
  source: z.string().trim().min(1, "نام مجله یا منبع الزامی است"),
  citation: z.string().trim().min(1, "متن استناد الزامی است"),
  status: z.enum(["reading", "summarizing", "drafting", "done"]),
  deadline: z.string().optional(),
  summary: z.string().optional(),
});

const STATUS_FA: Record<ResearchItem["status"], string> = {
  reading: "در حال مطالعه",
  summarizing: "خلاصه‌برداری",
  drafting: "نگارش",
  done: "تکمیل‌شده",
};

export function ResearchSection() {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const items = usePanelStore((s) => s.state?.researchItems ?? []);
  const updateState = usePanelStore((s) => s.updateState);
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof researchSchema>>({
    resolver: zodResolver(researchSchema),
    defaultValues: {
      title: "",
      authors: "",
      year: "2025",
      source: "",
      citation: "",
      status: "reading",
      deadline: "",
      summary: "",
    },
  });

  function onAdd(values: z.infer<typeof researchSchema>) {
    const nowIso = new Date().toISOString();
    const item: ResearchItem = {
      id: crypto.randomUUID(),
      ...values,
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      researchItems: [item, ...prev.researchItems],
    }));
    notify.success("منبع پژوهشی ثبت شد");
    setOpen(false);
    form.reset();
  }

  function updateStatus(id: string, status: ResearchItem["status"]) {
    updateState((prev) => ({
      ...prev,
      researchItems: prev.researchItems.map((r) =>
        r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r
      ),
    }));
  }

  function removeItem(id: string) {
    updateState((prev) => ({
      ...prev,
      researchItems: prev.researchItems.filter((r) => r.id !== id),
    }));
    notify.info("مورد پژوهشی حذف شد");
  }

  async function copyCitation(text: string) {
    await navigator.clipboard?.writeText(text);
    notify.success("استناد کپی شد");
  }

  return (
    <div>
      <SectionHeader
        panel="girl"
        sectionId="special"
        title="مدیریت تحقیقات"
        description="پیگیری مقالات، منابع، استنادها، وضعیت نگارش و ددلاین‌های پژوهش"
        onExport={(fmt) => void exportSection("research", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            <span>مقاله جدید</span>
          </Button>
        }
      />

      <Card variant="glass" className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <Scale className="size-5 text-primary" />
          <div>
            <p className="text-sm font-extrabold">حل‌وفصل اختلافات معاملات نفتی با IOCs</p>
            <p className="text-xs text-muted-foreground">
              مقاله پژوهشی تعاملی ۱۲ بخشی به همراه ترجمه، اسلاید، پانویس‌ها و قوانین
            </p>
          </div>
        </div>
        <Button asChild variant="gradient" size="sm">
          <Link href="/girl/courses?module=oil-disputes">باز کردن مقاله کامل ←</Link>
        </Button>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <Card key={item.id} variant="glass" className="flex flex-col justify-between gap-3 p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm leading-6 font-extrabold">{item.title}</h3>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="حذف"
                  onClick={() => removeItem(item.id)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.authors} • {item.source} ({item.year})
              </p>
              {item.summary && <p className="mt-2 text-xs leading-6">{item.summary}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge>{STATUS_FA[item.status]}</Badge>
                {item.deadline && (
                  <Badge variant="outline">ددلاین: {formatJalaliShort(item.deadline)}</Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
              <Select
                value={item.status}
                onValueChange={(v) => updateStatus(item.id, v as ResearchItem["status"])}
              >
                <SelectTrigger className="h-8 w-40 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="reading">در حال مطالعه</SelectItem>
                  <SelectItem value="summarizing">خلاصه‌برداری</SelectItem>
                  <SelectItem value="drafting">نگارش</SelectItem>
                  <SelectItem value="done">تکمیل‌شده</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="xs"
                onClick={() => void copyCitation(item.citation)}
                className="gap-1.5"
              >
                <Copy className="size-3.5" />
                کپی استناد
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle>افزودن منبع پژوهشی</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onAdd)} className="flex flex-col gap-2.5">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="res-title">عنوان مقاله</FieldLabel>
                  <Input id="res-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-2">
              <Controller
                control={form.control}
                name="authors"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="res-auth">نویسنده</FieldLabel>
                    <Input id="res-auth" {...field} />
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="year"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="res-year">سال</FieldLabel>
                    <Input id="res-year" dir="ltr" {...field} />
                  </Field>
                )}
              />
            </div>
            <Controller
              control={form.control}
              name="source"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="res-src">ژورنال / ناشر</FieldLabel>
                  <Input id="res-src" {...field} />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="citation"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="res-cit">متن استناد (APA / حقوقی)</FieldLabel>
                  <Textarea id="res-cit" rows={2} {...field} />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="summary"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="res-sum">خلاصه</FieldLabel>
                  <Textarea id="res-sum" rows={2} {...field} />
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ثبت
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
