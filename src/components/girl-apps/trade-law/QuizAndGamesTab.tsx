"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Trophy, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GLOSSARY,
  QUESTION_BANK,
  SPELLING_WORDS,
  TRADE_LAW_CONFIG,
  type QuizBankQuestion,
  type SpellingWordEntry,
} from "@/content/girl/trade-law";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { useSpeechTts } from "../useSpeechTts";
import { shuffleArr } from "./engines";

const DAY_MS = 24 * 60 * 60 * 1000;

export function QuizAndGamesTab({
  initialSubtab = "quiz",
}: {
  initialSubtab?: "quiz" | "vocab" | "spelling";
}) {
  const { notify } = useNotice();
  const tts = useSpeechTts();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const tl = state?.girlLegacyModules?.tradeLaw;
  const quizLocks = tl?.quizLocks ?? {};
  const quizHistory = (tl?.quizHistory ?? []) as Array<{
    id: string;
    label: string;
    score: number;
    correct: number;
    total: number;
    date: string;
  }>;

  const [subtab, setSubtab] = useState<"quiz" | "vocab" | "spelling">(initialSubtab);
  useEffect(() => {
    setSubtab(initialSubtab);
  }, [initialSubtab]);

  // QUIZ STATE
  const [chapter, setChapter] = useState<"sec1" | "sec2" | "all">("sec1");
  const [version, setVersion] = useState<"A" | "B" | "C">("A");
  const [qCount, setQCount] = useState<10 | 20>(10);
  const [quizActive, setQuizActive] = useState<{
    quizId: string;
    mode: "normal" | "timed";
    questions: QuizBankQuestion[];
    index: number;
    score: number;
    correct: number;
    wrong: number;
    retriedThisQ: boolean;
    disabledOption: number | null;
    feedback: string | null;
    answered: boolean;
    done: boolean;
    timeLeft: number;
  } | null>(null);
  const [retryModalQ, setRetryModalQ] = useState<QuizBankQuestion | null>(null);

  const normalId = `${chapter}_${version}_normal`;
  const timedId = `${chapter}_${version}_timed`;
  const nowMs = Date.now();
  const normalLockedMs = quizLocks[normalId]
    ? Math.max(0, DAY_MS - (nowMs - quizLocks[normalId]))
    : 0;
  const timedLockedMs = quizLocks[timedId] ? Math.max(0, DAY_MS - (nowMs - quizLocks[timedId])) : 0;

  useEffect(() => {
    if (!quizActive || quizActive.mode !== "timed" || quizActive.answered || quizActive.done)
      return;
    const id = setInterval(() => {
      setQuizActive((cur) => {
        if (!cur || cur.answered || cur.done) return cur;
        if (cur.timeLeft <= 1) {
          const q = cur.questions[cur.index]!;
          return {
            ...cur,
            timeLeft: 0,
            answered: true,
            wrong: cur.wrong + 1,
            feedback: `⏱ زمان تمام شد! پاسخ صحیح: «${q.options[q.correct]}»`,
          };
        }
        return { ...cur, timeLeft: cur.timeLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [quizActive?.mode, quizActive?.answered, quizActive?.done, quizActive?.index]); // eslint-disable-line react-hooks/exhaustive-deps

  function startQuiz(mode: "normal" | "timed") {
    const pool =
      chapter === "all"
        ? [...QUESTION_BANK.sec1[version], ...QUESTION_BANK.sec2[version]]
        : [...QUESTION_BANK[chapter][version]];
    const picked = shuffleArr(pool).slice(0, Math.min(qCount, pool.length));
    const firstDiff = picked[0]?.diff ?? "medium";
    setQuizActive({
      quizId: `${chapter}_${version}_${mode}`,
      mode,
      questions: picked,
      index: 0,
      score: 0,
      correct: 0,
      wrong: 0,
      retriedThisQ: false,
      disabledOption: null,
      feedback: null,
      answered: false,
      done: false,
      timeLeft: TRADE_LAW_CONFIG.diffConfig[firstDiff].time,
    });
  }

  function finishQuiz(finalScore: number, correctCount: number, total: number, quizId: string) {
    const now = Date.now();
    const record = {
      id: crypto.randomUUID(),
      label: `${TRADE_LAW_CONFIG.chapterLabels[chapter]} · ${TRADE_LAW_CONFIG.versionLabels[version]}`,
      score: finalScore,
      correct: correctCount,
      total,
      date: new Date(now).toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      girlLegacyModules: {
        ...prev.girlLegacyModules!,
        tradeLaw: {
          ...prev.girlLegacyModules!.tradeLaw,
          quizLocks: {
            ...prev.girlLegacyModules!.tradeLaw.quizLocks,
            [quizId]: now,
          },
          quizHistory: [record, ...prev.girlLegacyModules!.tradeLaw.quizHistory].slice(0, 100),
        },
      },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "quiz_finish",
          timestamp: new Date(now).toISOString(),
          payload: {
            title: record.label,
            score: correctCount,
            total,
            percent: Math.round((correctCount / total) * 100),
          },
        },
        ...prev.activityLog,
      ],
    }));
  }

  function chooseQuizOption(optIdx: number) {
    if (!quizActive || quizActive.answered || quizActive.done) return;
    const q = quizActive.questions[quizActive.index]!;
    const pts = TRADE_LAW_CONFIG.diffConfig[q.diff].points;

    if (optIdx === q.correct) {
      const earned = quizActive.retriedThisQ ? 1 : pts;
      setQuizActive({
        ...quizActive,
        score: quizActive.score + earned,
        correct: quizActive.correct + 1,
        answered: true,
        feedback: `🎉 صحیح! (+${toPersianDigits(earned)} امتیاز) — ${q.exp}`,
      });
      return;
    }

    if (quizActive.mode === "normal" && !quizActive.retriedThisQ) {
      setQuizActive({ ...quizActive, disabledOption: optIdx });
      setRetryModalQ(q);
      return;
    }

    setQuizActive({
      ...quizActive,
      wrong: quizActive.wrong + 1,
      answered: true,
      feedback: `❌ پاسخ صحیح: «${q.options[q.correct]}» — ${q.exp}`,
    });
  }

  function advanceQuiz() {
    if (!quizActive) return;
    const nextIdx = quizActive.index + 1;
    if (nextIdx >= quizActive.questions.length) {
      setQuizActive({ ...quizActive, done: true });
      finishQuiz(
        quizActive.score,
        quizActive.correct,
        quizActive.questions.length,
        quizActive.quizId
      );
      return;
    }
    const nextQ = quizActive.questions[nextIdx]!;
    setQuizActive({
      ...quizActive,
      index: nextIdx,
      retriedThisQ: false,
      disabledOption: null,
      feedback: null,
      answered: false,
      timeLeft: TRADE_LAW_CONFIG.diffConfig[nextQ.diff].time,
    });
  }

  // VOCAB MATCH GAME
  const [matchPairs, setMatchPairs] = useState(() => shuffleArr(GLOSSARY).slice(0, 6));
  const [matchLeftOpts, setMatchLeftOpts] = useState<string[]>(() =>
    shuffleArr(matchPairs.map((p) => p.en))
  );
  const [matchRightOpts, setMatchRightOpts] = useState<string[]>(() =>
    shuffleArr(matchPairs.map((p) => p.fa))
  );
  const [selectedEn, setSelectedEn] = useState<string | null>(null);
  const [matchedEn, setMatchedEn] = useState<string[]>([]);
  const [matchScore, setMatchScore] = useState(0);

  function resetMatchGame() {
    const next = shuffleArr(GLOSSARY).slice(0, 6);
    setMatchPairs(next);
    setMatchLeftOpts(shuffleArr(next.map((p) => p.en)));
    setMatchRightOpts(shuffleArr(next.map((p) => p.fa)));
    setSelectedEn(null);
    setMatchedEn([]);
    setMatchScore(0);
  }

  function handleMatchRight(fa: string) {
    if (!selectedEn) return;
    const pair = matchPairs.find((p) => p.en === selectedEn);
    if (pair && pair.fa === fa) {
      const nextMatched = [...matchedEn, selectedEn];
      setMatchedEn(nextMatched);
      setMatchScore((s) => s + 5);
      setSelectedEn(null);
      if (nextMatched.length === matchPairs.length) {
        notify.success("آفرین! تمام واژگان را درست تطبیق دادی!");
      }
    } else {
      notify.error("تطبیق اشتباه بود؛ دوباره امتحان کن");
      setSelectedEn(null);
    }
  }

  // SPELLING GAME (8-word rounds, 3 attempts)
  const [spRound, setSpRound] = useState<SpellingWordEntry[]>(() =>
    shuffleArr(SPELLING_WORDS).slice(0, 8)
  );
  const [spIdx, setSpIdx] = useState(0);
  const [spTiles, setSpTiles] = useState<Array<{ id: number; ch: string; used: boolean }>>(() =>
    shuffleArr(
      spRound[0]!.word
        .toUpperCase()
        .split("")
        .map((ch, id) => ({ id, ch, used: false }))
    )
  );
  const [spPlaced, setSpPlaced] = useState<Array<{ id: number; ch: string }>>([]);
  const [spAttempts, setSpAttempts] = useState(3);
  const [spScore, setSpScore] = useState(0);
  const [spFeedback, setSpFeedback] = useState<string | null>(null);

  const curSpWord = spRound[spIdx];

  function loadSpellingWord(list: SpellingWordEntry[], index: number) {
    const w = list[index];
    if (!w) return;
    setSpTiles(
      shuffleArr(
        w.word
          .toUpperCase()
          .split("")
          .map((ch, id) => ({ id, ch, used: false }))
      )
    );
    setSpPlaced([]);
    setSpAttempts(3);
    setSpFeedback(null);
  }

  function checkSpelling() {
    if (!curSpWord) return;
    const built = spPlaced.map((p) => p.ch).join("");
    if (built === curSpWord.word.toUpperCase()) {
      const diffKey =
        curSpWord.word.length <= 4 ? "easy" : curSpWord.word.length <= 7 ? "medium" : "hard";
      const pts = TRADE_LAW_CONFIG.spDiffMeta[diffKey].points[3 - spAttempts] ?? 1;
      setSpScore((s) => s + pts);
      setSpFeedback(`✅ عالی! «${curSpWord.word}» (+${toPersianDigits(pts)} امتیاز)`);
    } else if (spAttempts > 1) {
      setSpAttempts((a) => a - 1);
      setSpFeedback(`❌ نادرست! ${toPersianDigits(spAttempts - 1)} فرصت دیگر باقی است.`);
      setSpTiles((tiles) => tiles.map((t) => ({ ...t, used: false })));
      setSpPlaced([]);
    } else {
      setSpAttempts(0);
      setSpFeedback(`پاسخ صحیح: ${curSpWord.word}`);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={subtab === "quiz" ? "gradient" : "glass"}
          size="sm"
          onClick={() => setSubtab("quiz")}
        >
          آزمون هوشمند
        </Button>
        <Button
          variant={subtab === "vocab" ? "gradient" : "glass"}
          size="sm"
          onClick={() => setSubtab("vocab")}
        >
          بازی تطبیق واژگان
        </Button>
        <Button
          variant={subtab === "spelling" ? "gradient" : "glass"}
          size="sm"
          onClick={() => setSubtab("spelling")}
        >
          بازی املای حروف
        </Button>
      </div>

      {subtab === "quiz" && (
        <Card variant="glass" className="p-5">
          {!quizActive ? (
            <div className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">بخش</label>
                  <Select
                    value={chapter}
                    onValueChange={(v) => setChapter(v as "sec1" | "sec2" | "all")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sec1">{TRADE_LAW_CONFIG.chapterLabels.sec1}</SelectItem>
                      <SelectItem value="sec2">{TRADE_LAW_CONFIG.chapterLabels.sec2}</SelectItem>
                      <SelectItem value="all">{TRADE_LAW_CONFIG.chapterLabels.all}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">نسخه آزمون</label>
                  <Select value={version} onValueChange={(v) => setVersion(v as "A" | "B" | "C")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="A">{TRADE_LAW_CONFIG.versionLabels.A}</SelectItem>
                      <SelectItem value="B">{TRADE_LAW_CONFIG.versionLabels.B}</SelectItem>
                      <SelectItem value="C">{TRADE_LAW_CONFIG.versionLabels.C}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">تعداد سؤال</label>
                  <Select
                    value={String(qCount)}
                    onValueChange={(v) => setQCount(Number(v) as 10 | 20)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">۱۰ سؤال</SelectItem>
                      <SelectItem value="20">۲۰ سؤال</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="gradient"
                  disabled={normalLockedMs > 0}
                  onClick={() => startQuiz("normal")}
                >
                  {normalLockedMs > 0
                    ? "آزمون عادی امروز تکمیل شده (قفل ۲۴ ساعته)"
                    : "شروع آزمون عادی"}
                </Button>
                <Button
                  variant="outline"
                  disabled={timedLockedMs > 0}
                  onClick={() => startQuiz("timed")}
                >
                  {timedLockedMs > 0
                    ? "آزمون تایمی امروز تکمیل شده (قفل ۲۴ ساعته)"
                    : "شروع آزمون تایمی"}
                </Button>
              </div>

              {quizHistory.length > 0 && (
                <div className="mt-2 border-t border-border/50 pt-3">
                  <p className="mb-2 text-xs font-extrabold">سوابق آزمون‌های اخیر:</p>
                  <div className="flex flex-col gap-1.5 text-xs">
                    {quizHistory.slice(0, 5).map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between rounded-lg bg-background/35 px-3 py-2"
                      >
                        <span>{h.label}</span>
                        <Badge variant="secondary">
                          {toPersianDigits(h.correct)} از {toPersianDigits(h.total)} (امتیاز:{" "}
                          {toPersianDigits(h.score)})
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : quizActive.done ? (
            <div className="py-6 text-center">
              <Trophy className="mx-auto mb-2 size-10 text-amber-400" />
              <h3 className="text-lg font-extrabold">پایان آزمون!</h3>
              <p className="mt-2 text-sm">
                امتیاز: {toPersianDigits(quizActive.score)} • صحیح:{" "}
                {toPersianDigits(quizActive.correct)} از{" "}
                {toPersianDigits(quizActive.questions.length)}
              </p>
              <Button
                variant="gradient"
                size="sm"
                className="mt-4"
                onClick={() => setQuizActive(null)}
              >
                بازگشت به تنظیمات آزمون
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge>
                  سؤال {toPersianDigits(quizActive.index + 1)} از{" "}
                  {toPersianDigits(quizActive.questions.length)}
                </Badge>
                <div className="flex items-center gap-2">
                  {quizActive.mode === "timed" && (
                    <Badge variant={quizActive.timeLeft <= 5 ? "destructive" : "secondary"}>
                      {toPersianDigits(quizActive.timeLeft)} ثانیه
                    </Badge>
                  )}
                  <Badge variant="outline">امتیاز: {toPersianDigits(quizActive.score)}</Badge>
                </div>
              </div>

              <Progress
                value={((quizActive.index + 1) / quizActive.questions.length) * 100}
                className="h-2"
              />

              <p className="text-base font-extrabold">
                {quizActive.questions[quizActive.index]!.prompt}
              </p>

              <div className="grid gap-2">
                {quizActive.questions[quizActive.index]!.options.map((opt, idx) => (
                  <Button
                    key={idx}
                    variant="glass"
                    disabled={quizActive.answered || quizActive.disabledOption === idx}
                    onClick={() => chooseQuizOption(idx)}
                    className="h-auto justify-start rounded-xl px-4 py-3 text-right whitespace-normal"
                  >
                    {opt}
                  </Button>
                ))}
              </div>

              {quizActive.feedback && (
                <div className="rounded-xl bg-background/45 p-3 text-xs font-bold">
                  {quizActive.feedback}
                </div>
              )}

              <div className="flex justify-between">
                <Button variant="ghost" size="xs" onClick={() => setQuizActive(null)}>
                  خروج
                </Button>
                <div className="flex gap-2">
                  {!quizActive.answered && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setQuizActive({
                          ...quizActive,
                          answered: true,
                          feedback: `پاسخ صحیح: «${quizActive.questions[quizActive.index]!.options[quizActive.questions[quizActive.index]!.correct]}»`,
                        })
                      }
                    >
                      نمی‌دانم
                    </Button>
                  )}
                  {quizActive.answered && (
                    <Button variant="gradient" size="sm" onClick={advanceQuiz}>
                      {quizActive.index + 1 >= quizActive.questions.length
                        ? "مشاهده نتیجه"
                        : "سؤال بعدی ←"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {subtab === "vocab" && (
        <Card variant="glass" className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-extrabold">بازی تطبیق واژگان</h3>
            <div className="flex items-center gap-2">
              <Badge>امتیاز: {toPersianDigits(matchScore)}</Badge>
              <Button variant="outline" size="xs" onClick={resetMatchGame}>
                <RotateCcw className="size-3.5" />
                دور جدید
              </Button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              {matchLeftOpts.map((en) => {
                const done = matchedEn.includes(en);
                return (
                  <Button
                    key={en}
                    dir="ltr"
                    variant={selectedEn === en ? "gradient" : done ? "secondary" : "glass"}
                    disabled={done}
                    onClick={() => setSelectedEn(en)}
                    className="font-en justify-start"
                  >
                    {en}
                  </Button>
                );
              })}
            </div>
            <div className="flex flex-col gap-2">
              {matchRightOpts.map((fa) => {
                const matched = matchPairs.some((p) => p.fa === fa && matchedEn.includes(p.en));
                return (
                  <Button
                    key={fa}
                    variant={matched ? "secondary" : "glass"}
                    disabled={matched}
                    onClick={() => handleMatchRight(fa)}
                    className="justify-start text-right"
                  >
                    {fa}
                  </Button>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {subtab === "spelling" && curSpWord && (
        <Card variant="glass" className="flex flex-col gap-4 p-5 text-center">
          <div className="flex items-center justify-between">
            <Badge>
              واژه {toPersianDigits(spIdx + 1)} از {toPersianDigits(spRound.length)}
            </Badge>
            <div className="flex gap-2">
              <Badge variant="outline">فرصت: {toPersianDigits(spAttempts)}</Badge>
              <Badge>امتیاز: {toPersianDigits(spScore)}</Badge>
            </div>
          </div>

          <div>
            <p className="text-lg font-extrabold">{curSpWord.fa}</p>
            <p className="text-xs text-muted-foreground">{curSpWord.pos}</p>
            <Button
              variant="outline"
              size="xs"
              className="mt-2"
              onClick={() => tts.speak(curSpWord.word, "en-US")}
            >
              <Volume2 className="size-3.5" />
              تلفظ کلمه
            </Button>
          </div>

          <div
            dir="ltr"
            className="font-en flex min-h-[52px] flex-wrap items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-background/35 p-3"
          >
            {spPlaced.length === 0 ? (
              <span className="text-xs text-muted-foreground">حروف را به ترتیب انتخاب کن...</span>
            ) : (
              spPlaced.map((p, idx) => (
                <Button
                  key={`${p.id}-${idx}`}
                  size="sm"
                  variant="default"
                  onClick={() => {
                    setSpPlaced((arr) => arr.filter((_, i) => i !== idx));
                    setSpTiles((tiles) =>
                      tiles.map((t) => (t.id === p.id ? { ...t, used: false } : t))
                    );
                  }}
                >
                  {p.ch}
                </Button>
              ))
            )}
          </div>

          <div dir="ltr" className="font-en flex flex-wrap justify-center gap-1.5">
            {spTiles.map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant="glass"
                disabled={t.used}
                onClick={() => {
                  setSpTiles((tiles) =>
                    tiles.map((x) => (x.id === t.id ? { ...x, used: true } : x))
                  );
                  setSpPlaced((arr) => [...arr, { id: t.id, ch: t.ch }]);
                }}
              >
                {t.ch}
              </Button>
            ))}
          </div>

          {spFeedback && <p className="text-xs font-bold">{spFeedback}</p>}

          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="gradient" size="sm" onClick={checkSpelling}>
              بررسی املا
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (spIdx + 1 < spRound.length) {
                  const next = spIdx + 1;
                  setSpIdx(next);
                  loadSpellingWord(spRound, next);
                } else {
                  const nextRound = shuffleArr(SPELLING_WORDS).slice(0, 8);
                  setSpRound(nextRound);
                  setSpIdx(0);
                  loadSpellingWord(nextRound, 0);
                }
              }}
            >
              واژه بعدی ←
            </Button>
          </div>
        </Card>
      )}

      {/* Normal Mode Retry Dialog */}
      <Dialog open={Boolean(retryModalQ)} onOpenChange={(o) => !o && setRetryModalQ(null)}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>تلاش مجدد</DialogTitle>
            <DialogDescription>
              پاسخ نادرست بود. پاسخ صحیح: «{retryModalQ?.options[retryModalQ.correct]}». آیا
              می‌خواهی با کسر ۲ امتیاز (و برگشت ۱ امتیاز در صورت پاسخ صحیح) دوباره تلاش کنی؟
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="gradient"
              onClick={() => {
                if (!quizActive) return;
                setQuizActive({
                  ...quizActive,
                  score: quizActive.score - 2,
                  retriedThisQ: true,
                });
                setRetryModalQ(null);
              }}
            >
              بله، تلاش مجدد
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!quizActive || !retryModalQ) return;
                setRetryModalQ(null);
                setQuizActive({
                  ...quizActive,
                  wrong: quizActive.wrong + 1,
                  answered: true,
                  feedback: `❌ پاسخ صحیح: «${retryModalQ.options[retryModalQ.correct]}»`,
                });
              }}
            >
              خیر، رد شدن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
