"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Play, Plus, Trash2, Trophy } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { QuizDeck } from "@/core/storage/types";
import { scoreQuizAttempt } from "@/core/study/quizScoring";
import { toPersianDigits } from "@/core/utils/digits";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

const quizCreateSchema = z.object({
  title: z.string().trim().min(1, "عنوان آزمون الزامی است"),
  subject: z.string().trim().min(1, "موضوع آزمون الزامی است"),
  prompt: z.string().trim().min(1, "صورت سؤال اول الزامی است"),
  opt0: z.string().trim().min(1, "گزینه ۱ الزامی است"),
  opt1: z.string().trim().min(1, "گزینه ۲ الزامی است"),
  opt2: z.string().trim().min(1, "گزینه ۳ الزامی است"),
  opt3: z.string().trim().min(1, "گزینه ۴ الزامی است"),
});

export function ExamsSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const quizzes = usePanelStore((s) => s.state?.quizzes ?? []);
  const updateState = usePanelStore((s) => s.updateState);

  const [createOpen, setCreateOpen] = useState(false);
  const [runningQuiz, setRunningQuiz] = useState<QuizDeck | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [resultPercent, setResultPercent] = useState<number | null>(null);

  const form = useForm<z.infer<typeof quizCreateSchema>>({
    resolver: zodResolver(quizCreateSchema),
    defaultValues: {
      title: "",
      subject: panel === "boy" ? "الگوریتم و کدنویسی" : "حقوق بین‌الملل",
      prompt: "",
      opt0: "",
      opt1: "",
      opt2: "",
      opt3: "",
    },
  });

  function createQuiz(values: z.infer<typeof quizCreateSchema>) {
    const nowIso = new Date().toISOString();
    const quiz: QuizDeck = {
      id: crypto.randomUUID(),
      title: values.title,
      subject: values.subject,
      questions: [
        {
          id: crypto.randomUUID(),
          prompt: values.prompt,
          options: [values.opt0, values.opt1, values.opt2, values.opt3],
          correctIndex: 0,
        },
      ],
      attempts: [],
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      quizzes: [quiz, ...prev.quizzes],
    }));
    notify.success("آزمون جدید اضافه شد");
    setCreateOpen(false);
    form.reset();
  }

  function finishQuiz() {
    if (!runningQuiz) return;
    const summary = scoreQuizAttempt(runningQuiz.questions, answers);
    const nowIso = new Date().toISOString();
    setResultPercent(summary.percent);
    updateState((prev) => ({
      ...prev,
      quizzes: prev.quizzes.map((q) =>
        q.id === runningQuiz.id
          ? {
              ...q,
              attempts: [
                {
                  id: crypto.randomUUID(),
                  score: summary.correct,
                  total: summary.total,
                  date: nowIso,
                  durationSec: 60,
                },
                ...q.attempts,
              ],
            }
          : q
      ),
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "quiz_finish",
          timestamp: nowIso,
          payload: {
            title: runningQuiz.title,
            score: summary.correct,
            total: summary.total,
            percent: summary.percent,
          },
        },
        ...prev.activityLog,
      ],
    }));
    notify.success(`نمره شما: ${toPersianDigits(summary.percent)}٪`);
  }

  function deleteQuiz(id: string) {
    updateState((prev) => ({
      ...prev,
      quizzes: prev.quizzes.filter((q) => q.id !== id),
    }));
    notify.info("آزمون حذف شد");
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="exams"
        title="آزمون و تمرین"
        description={
          panel === "girl"
            ? "آزمون‌های زمان‌دار، بازی واژگان، املای حروف، تمرین پاراگراف و آزمونک‌های شخصی"
            : "آزمون‌های خودساخته و تمرین‌های کدنویسی و الگوریتم"
        }
        onExport={(fmt) => void exportSection("exams", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            <span>آزمون جدید</span>
          </Button>
        }
      />

      {panel === "girl" && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "آزمون حقوق تجارت", tab: "quiz", desc: "آزمون عادی و زمان‌دار (A/B/C)" },
            { label: "بازی تطبیق واژگان", tab: "vocab", desc: "رقابت سرعت و دقت واژگان" },
            { label: "بازی املای حروف", tab: "spelling", desc: "املای انگلیسی اصطلاحات حقوقی" },
            { label: "تمرین پاراگراف", tab: "practice", desc: "۴ نوع تمرین درک و واژگان" },
          ].map((m) => (
            <Card key={m.tab} variant="glass" className="flex flex-col justify-between gap-3 p-4">
              <div>
                <h3 className="text-sm font-extrabold">{m.label}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{m.desc}</p>
              </div>
              <Button asChild variant="gradient" size="xs">
                <Link href={`/girl/courses?module=trade-law&tab=${m.tab}`}>شروع ←</Link>
              </Button>
            </Card>
          ))}
        </div>
      )}

      {runningQuiz ? (
        <Card variant="glass" className="mx-auto max-w-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-extrabold">{runningQuiz.title}</h3>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setRunningQuiz(null);
                setResultPercent(null);
                setAnswers({});
              }}
            >
              بازگشت
            </Button>
          </div>

          {resultPercent !== null ? (
            <div className="py-6 text-center">
              <Trophy className="mx-auto mb-2 size-10 text-amber-400" />
              <p className="text-2xl font-extrabold">نمره شما: {toPersianDigits(resultPercent)}٪</p>
              <Button
                variant="gradient"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setResultPercent(null);
                  setAnswers({});
                }}
              >
                آزمون مجدد
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {runningQuiz.questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-border/60 bg-background/35 p-4">
                  <p className="mb-3 text-sm font-bold">
                    {toPersianDigits(idx + 1)}. {q.prompt}
                  </p>
                  <RadioGroup
                    value={answers[q.id] !== undefined ? String(answers[q.id]) : ""}
                    onValueChange={(v) => setAnswers((a) => ({ ...a, [q.id]: Number(v) }))}
                    className="gap-2"
                  >
                    {q.options.map((opt, optIdx) => (
                      <Label
                        key={optIdx}
                        className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-background/50"
                      >
                        <RadioGroupItem value={String(optIdx)} />
                        <span className="text-xs font-medium">{opt}</span>
                      </Label>
                    ))}
                  </RadioGroup>
                </div>
              ))}
              <Button variant="gradient" onClick={finishQuiz}>
                ثبت پاسخ‌ها و مشاهده نمره
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((q) => {
            const last = q.attempts[0];
            return (
              <Card key={q.id} variant="glass" className="flex flex-col justify-between gap-3 p-5">
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-extrabold">{q.title}</h3>
                      <Badge variant="secondary" className="mt-1">
                        {q.subject}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="حذف آزمون"
                      onClick={() => deleteQuiz(q.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {toPersianDigits(q.questions.length)} سؤال
                    {last
                      ? ` • آخرین نمره: ${toPersianDigits(last.score)} از ${toPersianDigits(last.total)}`
                      : ""}
                  </p>
                </div>
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={() => {
                    setAnswers({});
                    setResultPercent(null);
                    setRunningQuiz(q);
                  }}
                >
                  <Play className="size-4" />
                  شروع آزمون
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle>ساخت آزمون جدید</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(createQuiz)} className="flex flex-col gap-2.5">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="q-title">عنوان آزمون</FieldLabel>
                  <Input id="q-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="subject"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="q-subject">موضوع</FieldLabel>
                  <Input id="q-subject" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="prompt"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="q-prompt">سؤال نمونه</FieldLabel>
                  <Input id="q-prompt" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-2">
              {(["opt0", "opt1", "opt2", "opt3"] as const).map((k, idx) => (
                <Controller
                  key={k}
                  control={form.control}
                  name={k}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={`q-${k}`}>
                        {idx === 0 ? "گزینه ۱ (صحیح)" : `گزینه ${toPersianDigits(idx + 1)}`}
                      </FieldLabel>
                      <Input id={`q-${k}`} {...field} />
                    </Field>
                  )}
                />
              ))}
            </div>
            <DialogFooter className="gap-2 pt-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ساخت آزمون
              </Button>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
