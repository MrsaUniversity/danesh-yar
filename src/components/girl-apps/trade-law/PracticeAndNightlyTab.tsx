"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { SECTIONS, TRADE_LAW_CONFIG } from "@/content/girl/trade-law";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { useSpeechTts } from "../useSpeechTts";
import {
  applyTradeLawSrsReview,
  buildNightlyReviewPlan,
  buildParagraphPracticeQuestions,
  joinReconTokens,
  normalizeTradeLawSrs,
  type PracticeQuestion,
  type ReconToken,
} from "./engines";

function ExerciseRunner({
  title,
  questions,
  onAnswerVocab,
  onFinish,
  onExit,
}: {
  title: string;
  questions: PracticeQuestion[];
  onAnswerVocab?: (q: PracticeQuestion, correct: boolean) => void;
  onFinish?: (correctCount: number, total: number, wrongQs: PracticeQuestion[]) => void;
  onExit: () => void;
}) {
  const tts = useSpeechTts();
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongQs, setWrongQs] = useState<PracticeQuestion[]>([]);
  const [answered, setAnswered] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showFa, setShowFa] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [placedTokens, setPlacedTokens] = useState<ReconToken[]>([]);
  const [poolTokens, setPoolTokens] = useState<ReconToken[]>(() => questions[0]?.tokens ?? []);

  const done = idx >= questions.length;
  const q = questions[idx];

  function goToNext() {
    const nextIdx = idx + 1;
    if (nextIdx >= questions.length) {
      setIdx(nextIdx);
      onFinish?.(correctCount, questions.length, wrongQs);
      return;
    }
    setIdx(nextIdx);
    setAnswered(false);
    setFeedback(null);
    setShowFa(false);
    setShowNote(false);
    setPlacedTokens([]);
    setPoolTokens((questions[nextIdx]?.tokens ?? []).map((t) => ({ ...t, used: false })));
  }

  function handleMc(opt: string) {
    if (!q || answered) return;
    const isCorrect = opt === q.correctText;
    setAnswered(true);
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setFeedback(`✅ آفرین! ${q.explanation}`);
    } else {
      setWrongQs((w) => [...w, q]);
      setFeedback(`❌ نادرست! ${q.explanation}`);
    }
    onAnswerVocab?.(q, isCorrect);
  }

  function submitRecon() {
    if (!q || answered) return;
    const built = joinReconTokens(placedTokens);
    const isCorrect = built === q.targetSentence?.trim();
    setAnswered(true);
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setFeedback("✅ عالی! جمله را دقیقاً به ترتیب اصلی بازسازی کردید.");
    } else {
      setWrongQs((w) => [...w, q]);
      setFeedback(`❌ ترتیب دقیق نبود. جمله صحیح: ${q.targetSentence}`);
    }
  }

  if (done || !q) {
    return (
      <Card variant="glass" className="p-6 text-center">
        <Sparkles className="mx-auto mb-2 size-10 text-primary" />
        <h3 className="text-lg font-extrabold">{title} تکمیل شد!</h3>
        <p className="mt-2 text-sm">
          پاسخ صحیح: {toPersianDigits(correctCount)} از {toPersianDigits(questions.length)}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="gradient" size="sm" onClick={onExit}>
            بازگشت
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="glass" className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge>{q.stageName || q.typeLabel}</Badge>
          {q.sourceLabel && <Badge variant="secondary">{q.sourceLabel}</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold">
            {toPersianDigits(idx + 1)} از {toPersianDigits(questions.length)}
          </span>
          <Button variant="ghost" size="xs" onClick={onExit}>
            خروج
          </Button>
        </div>
      </div>

      <Progress value={((idx + 1) / questions.length) * 100} className="h-2" />

      <p className="text-xs font-semibold text-muted-foreground">{q.instruction}</p>
      <p dir={q.isPromptEn ? "ltr" : "rtl"} className="text-base font-extrabold">
        {q.prompt}
      </p>

      {q.maskedSentence && (
        <p dir="ltr" className="font-en rounded-xl bg-background/35 p-3 text-left text-sm">
          {q.maskedSentence}
        </p>
      )}

      {q.type === "reconstruction" ? (
        <div className="flex flex-col gap-3">
          <div
            dir="ltr"
            className="font-en flex min-h-[56px] flex-wrap gap-1.5 rounded-xl border border-border/60 bg-background/35 p-3"
          >
            {placedTokens.map((t, i) => (
              <Button
                key={`${t.id}-${i}`}
                size="xs"
                variant="default"
                disabled={answered}
                onClick={() => {
                  setPlacedTokens((arr) => arr.filter((_, k) => k !== i));
                  setPoolTokens((p) => p.map((x) => (x.id === t.id ? { ...x, used: false } : x)));
                }}
              >
                {t.text}
              </Button>
            ))}
          </div>
          <div dir="ltr" className="font-en flex flex-wrap gap-1.5">
            {poolTokens.map((t) => (
              <Button
                key={t.id}
                size="xs"
                variant="glass"
                disabled={t.used || answered}
                onClick={() => {
                  setPoolTokens((p) => p.map((x) => (x.id === t.id ? { ...x, used: true } : x)));
                  setPlacedTokens((arr) => [...arr, t]);
                }}
              >
                {t.text}
              </Button>
            ))}
          </div>
          {!answered && (
            <div className="flex gap-2">
              <Button
                variant="gradient"
                size="sm"
                disabled={placedTokens.length !== poolTokens.length}
                onClick={submitRecon}
              >
                ثبت جمله
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPlacedTokens([]);
                  setPoolTokens((p) => p.map((x) => ({ ...x, used: false })));
                }}
              >
                <RotateCcw className="size-3.5" />
                پاک کردن
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-2">
          {(q.options ?? []).map((opt, i) => (
            <Button
              key={i}
              dir={q.isOptionsEn ? "ltr" : "rtl"}
              variant="glass"
              disabled={answered}
              onClick={() => handleMc(opt)}
              className={`h-auto justify-start rounded-xl px-4 py-3 whitespace-normal ${
                q.isOptionsEn ? "font-en text-left" : "text-right"
              }`}
            >
              {opt}
            </Button>
          ))}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-background/45 p-3 text-xs font-bold">{feedback}</div>
      )}

      {answered && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {q.speakText && (
              <Button variant="outline" size="xs" onClick={() => tts.speak(q.speakText!, "en-US")}>
                <Volume2 className="size-3.5" />
                تلفظ
              </Button>
            )}
            {q.faSentence && (
              <Button variant="outline" size="xs" onClick={() => setShowFa((s) => !s)}>
                معنی فارسی
              </Button>
            )}
            {q.grammarNoteFa && (
              <Button variant="outline" size="xs" onClick={() => setShowNote((s) => !s)}>
                نکته دستوری
              </Button>
            )}
          </div>
          <Button variant="gradient" size="sm" onClick={goToNext}>
            {idx + 1 >= questions.length ? "پایان" : "بعدی ←"}
          </Button>
        </div>
      )}

      {showFa && q.faSentence && (
        <div className="rounded-xl bg-background/35 p-3 text-xs leading-6">{q.faSentence}</div>
      )}
      {showNote && q.grammarNoteFa && (
        <div className="rounded-xl bg-background/35 p-3 text-xs leading-6 whitespace-pre-line">
          {q.grammarNoteFa}
        </div>
      )}
    </Card>
  );
}

export function ParagraphPracticeView({
  secId,
  paraId,
  onExit,
}: {
  secId: "sec1" | "sec2";
  paraId: number;
  onExit: () => void;
}) {
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const questions = useMemo(() => buildParagraphPracticeQuestions(secId, paraId), [secId, paraId]);

  const para = SECTIONS[secId].paragraphs.find((p) => p.id === paraId);

  return (
    <ExerciseRunner
      title={`تمرین ${para?.label ?? "پاراگراف"}`}
      questions={questions}
      onAnswerVocab={(q, isCorrect) => {
        if (!q.vocabRef || !state?.girlLegacyModules) return;
        updateState((prev) => {
          const curSrs = normalizeTradeLawSrs(prev.girlLegacyModules!.tradeLaw.srs);
          const nextSrs = applyTradeLawSrsReview(curSrs, q.vocabRef!, isCorrect);
          return {
            ...prev,
            girlLegacyModules: {
              ...prev.girlLegacyModules!,
              tradeLaw: {
                ...prev.girlLegacyModules!.tradeLaw,
                srs: nextSrs as unknown as Record<string, unknown>,
              },
            },
          };
        });
      }}
      onFinish={(correct, total) => {
        updateState((prev) => ({
          ...prev,
          girlLegacyModules: {
            ...prev.girlLegacyModules!,
            tradeLaw: {
              ...prev.girlLegacyModules!.tradeLaw,
              practiceStats: {
                ...prev.girlLegacyModules!.tradeLaw.practiceStats,
                [`${secId}_${paraId}`]: {
                  correct,
                  total,
                  lastAt: new Date().toISOString(),
                },
              },
            },
          },
        }));
      }}
      onExit={onExit}
    />
  );
}

export function NightlyReviewTab() {
  const { notify } = useNotice();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const tl = state?.girlLegacyModules?.tradeLaw;
  const srs = useMemo(() => normalizeTradeLawSrs(tl?.srs), [tl?.srs]);
  const [intervals, setIntervals] = useState<number[]>(() => srs.intervalsHours);
  const [sessionQs, setSessionQs] = useState<PracticeQuestion[] | null>(null);

  const plan = useMemo(
    () => buildNightlyReviewPlan(tl?.studyProgress ?? {}, srs),
    [tl?.studyProgress, srs]
  );

  function saveSrsIntervals() {
    updateState((prev) => ({
      ...prev,
      girlLegacyModules: {
        ...prev.girlLegacyModules!,
        tradeLaw: {
          ...prev.girlLegacyModules!.tradeLaw,
          srs: { ...srs, intervalsHours: intervals } as unknown as Record<string, unknown>,
        },
      },
    }));
    notify.success("بازه‌های مرور شبانه ذخیره شد");
  }

  if (sessionQs) {
    return (
      <ExerciseRunner
        title="مرور شبانه هوشمند"
        questions={sessionQs}
        onAnswerVocab={(q, isCorrect) => {
          if (!q.vocabRef) return;
          updateState((prev) => {
            const curSrs = normalizeTradeLawSrs(prev.girlLegacyModules!.tradeLaw.srs);
            const nextSrs = applyTradeLawSrsReview(curSrs, q.vocabRef!, isCorrect);
            return {
              ...prev,
              girlLegacyModules: {
                ...prev.girlLegacyModules!,
                tradeLaw: {
                  ...prev.girlLegacyModules!.tradeLaw,
                  srs: nextSrs as unknown as Record<string, unknown>,
                },
              },
            };
          });
        }}
        onExit={() => setSessionQs(null)}
      />
    );
  }

  const difficultCount = Object.values(srs.items).filter((i) => i.status === "difficult").length;
  const masteredCount = Object.values(srs.items).filter((i) => i.status === "mastered").length;

  return (
    <div className="flex flex-col gap-4">
      <Card variant="glass" className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold">مرور شبانه هوشمند (۴ مرحله‌ای)</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              واژگان ثبت‌شده: {toPersianDigits(Object.keys(srs.items).length)} • نیازمند تمرین:{" "}
              {toPersianDigits(difficultCount)} • تسلط کامل: {toPersianDigits(masteredCount)}
            </p>
          </div>
          <Button
            variant="gradient"
            disabled={plan.questions.length === 0}
            onClick={() => setSessionQs(plan.questions)}
          >
            شروع مرور شبانه ({toPersianDigits(plan.questions.length)} سؤال)
          </Button>
        </div>

        {plan.questions.length === 0 && (
          <p className="mt-4 rounded-xl bg-background/35 p-4 text-xs text-muted-foreground">
            برای شروع مرور شبانه، ابتدا از تب «متون موازی» حداقل یک پاراگراف را با دکمه «مطالعه شد»
            علامت بزنید.
          </p>
        )}
      </Card>

      <Card variant="glass" className="p-5">
        <h4 className="mb-3 text-sm font-extrabold">تنظیم بازه‌های مرور فاصله‌دار (ساعت)</h4>
        <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-6">
          {TRADE_LAW_CONFIG.srsStageLabels.map((lbl, i) => (
            <div key={lbl}>
              <Label className="mb-1 block text-xs">{lbl}</Label>
              <Input
                type="number"
                dir="ltr"
                min={0}
                value={intervals[i] ?? 0}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setIntervals((arr) => arr.map((x, idx) => (idx === i ? val : x)));
                }}
              />
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" className="mt-3" onClick={saveSrsIntervals}>
          ذخیره بازه‌ها
        </Button>
      </Card>
    </div>
  );
}
