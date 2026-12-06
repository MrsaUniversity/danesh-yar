"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Copy, Search, Volume2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GLOSSARY, SECTIONS, type WordDictEntry } from "@/content/girl/trade-law";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { useSpeechTts } from "./useSpeechTts";
import { getPersianHighlightPhrases, lookupWordEntry } from "./trade-law/engines";
import { NightlyReviewTab, ParagraphPracticeView } from "./trade-law/PracticeAndNightlyTab";
import { QuizAndGamesTab } from "./trade-law/QuizAndGamesTab";

function renderHighlightedPersian(text: string, highlights: string[]) {
  if (!highlights.length) return text;
  const escaped = highlights.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "g");
  const parts = text.split(re);
  return parts.map((part, idx) =>
    highlights.includes(part) ? (
      <mark key={idx} className="rounded bg-primary/25 px-1 font-bold text-foreground">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function TradeLawApp({ initialTab = "parallel" }: { initialTab?: string }) {
  const { notify } = useNotice();
  const tts = useSpeechTts();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const studyProgress = state?.girlLegacyModules?.tradeLaw.studyProgress ?? {};
  const [activeTab, setActiveTab] = useState(initialTab);
  const [inspector, setInspector] = useState<{
    entry: WordDictEntry;
    highlights: string[];
    paraKey: string;
  } | null>(null);
  const [glossaryFilterSec, setGlossaryFilterSec] = useState<"all" | "sec1" | "sec2">("all");
  const [glossarySearch, setGlossarySearch] = useState("");
  const [practiceTarget, setPracticeTarget] = useState<{
    secId: "sec1" | "sec2";
    paraId: number;
  } | null>(null);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    updateState(
      (prev) => ({
        ...prev,
        lastStudyContext: {
          label: "حقوق تجارت بین‌الملل",
          route: `/girl/courses?module=trade-law&tab=${activeTab}`,
          timestamp: new Date().toISOString(),
        },
      }),
      true
    );
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggleParaStudied(secId: "sec1" | "sec2", paraId: number) {
    const key = `${secId}_${paraId}`;
    const currently = Boolean(studyProgress[key]);
    updateState((prev) => ({
      ...prev,
      girlLegacyModules: {
        ...prev.girlLegacyModules!,
        tradeLaw: {
          ...prev.girlLegacyModules!.tradeLaw,
          studyProgress: {
            ...prev.girlLegacyModules!.tradeLaw.studyProgress,
            [key]: currently
              ? false
              : { studied: true, date: new Date().toISOString().slice(0, 10) },
          },
          lastParagraphId: key,
        },
      },
    }));
    notify.success(currently ? "علامت مطالعه برداشته شد" : "پاراگراف به‌عنوان مطالعه‌شده ثبت شد");
  }

  function handleWordClick(rawWord: string, paraKey: string) {
    const entry = lookupWordEntry(rawWord);
    if (!entry) {
      tts.speak(rawWord.replace(/[^A-Za-z-]/g, ""), "en-US");
      return;
    }
    const highlights = getPersianHighlightPhrases(entry.en);
    setInspector({ entry, highlights, paraKey });
  }

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    return GLOSSARY.filter((g) => {
      if (glossaryFilterSec !== "all" && g.sec !== glossaryFilterSec) return false;
      if (q && !g.en.toLowerCase().includes(q) && !g.fa.includes(q)) return false;
      return true;
    });
  }, [glossaryFilterSec, glossarySearch]);

  const studiedCount = Object.values(studyProgress).filter(Boolean).length;
  const totalParas = SECTIONS.sec1.paragraphs.length + SECTIONS.sec2.paragraphs.length;

  const normalizedMainTab =
    activeTab === "quiz" || activeTab === "vocab" || activeTab === "spelling"
      ? "quiz"
      : activeTab === "practice"
        ? "practice"
        : activeTab === "nightly"
          ? "nightly"
          : activeTab === "glossary"
            ? "glossary"
            : activeTab === "raw"
              ? "raw"
              : "parallel";

  if (practiceTarget) {
    return (
      <ParagraphPracticeView
        secId={practiceTarget.secId}
        paraId={practiceTarget.paraId}
        onExit={() => setPracticeTarget(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="girl-trade-law-app">
      <Card variant="glass" className="p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge className="mb-1">حقوق تجارت بین‌الملل (بخش ۱ و ۲)</Badge>
            <h2 className="text-lg font-extrabold md:text-xl">
              {SECTIONS.sec1.faTitle} و {SECTIONS.sec2.faTitle}
            </h2>
          </div>
          <Badge variant="secondary">
            پاراگراف‌های مطالعه‌شده: {toPersianDigits(studiedCount)} از{" "}
            {toPersianDigits(totalParas)}
          </Badge>
        </div>
      </Card>

      {inspector && (
        <Card
          variant="glass"
          className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 border-primary p-4 shadow-lg"
        >
          <div>
            <div className="flex items-center gap-2">
              <span dir="ltr" className="font-en text-base font-extrabold text-primary">
                {inspector.entry.en}
              </span>
              <Badge variant="secondary">{inspector.entry.pos}</Badge>
            </div>
            <p className="mt-1 text-sm font-bold">{inspector.entry.fa}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              onClick={() => tts.speak(inspector.entry.en, "en-US")}
            >
              <Volume2 className="size-3.5" />
              تلفظ
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="بستن"
              onClick={() => setInspector(null)}
            >
              <X className="size-4" />
            </Button>
          </div>
        </Card>
      )}

      <Tabs value={normalizedMainTab} onValueChange={setActiveTab} dir="rtl">
        <TabsList className="mb-3 flex h-auto flex-wrap gap-1">
          <TabsTrigger value="parallel">متون موازی</TabsTrigger>
          <TabsTrigger value="glossary">واژه‌نامه ({toPersianDigits(GLOSSARY.length)})</TabsTrigger>
          <TabsTrigger value="raw">متن خام</TabsTrigger>
          <TabsTrigger value="quiz">آزمون و بازی‌ها</TabsTrigger>
          <TabsTrigger value="nightly">مرور شبانه SRS</TabsTrigger>
        </TabsList>

        <TabsContent value="parallel" className="flex flex-col gap-5">
          {(["sec1", "sec2"] as const).map((secKey) => {
            const sec = SECTIONS[secKey];
            return (
              <div key={secKey} className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-5 text-primary" />
                  <h3 className="text-base font-extrabold">
                    {sec.badge}: {sec.faTitle}
                  </h3>
                </div>

                {sec.paragraphs.map((p) => {
                  const pKey = `${secKey}_${p.id}`;
                  const studied = Boolean(studyProgress[pKey]);
                  const highlights = inspector?.paraKey === pKey ? inspector.highlights : [];
                  return (
                    <Card key={pKey} variant="glass" className="flex flex-col gap-3 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
                        <h4 className="text-sm font-extrabold">{p.label}</h4>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => tts.speak(p.en, "en-US")}
                          >
                            <Volume2 className="size-3.5" />
                            شنیدن
                          </Button>
                          <Button
                            variant={studied ? "gradient" : "outline"}
                            size="xs"
                            onClick={() => toggleParaStudied(secKey, p.id)}
                          >
                            <CheckCircle2 className="size-3.5" />
                            {studied ? "مطالعه شد" : "علامت مطالعه"}
                          </Button>
                          <Button
                            variant="glass"
                            size="xs"
                            onClick={() => setPracticeTarget({ secId: secKey, paraId: p.id })}
                          >
                            تمرین پاراگراف ←
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-4 lg:grid-cols-2">
                        <p className="rounded-xl bg-background/30 p-3.5 text-sm leading-7">
                          {renderHighlightedPersian(p.fa, highlights)}
                        </p>

                        <p
                          dir="ltr"
                          className="font-en rounded-xl bg-background/30 p-3.5 text-left text-sm leading-7"
                        >
                          {p.en.split(/(\s+)/).map((tok, i) =>
                            /^\s+$/.test(tok) ? (
                              tok
                            ) : (
                              <span
                                key={i}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleWordClick(tok, pKey)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleWordClick(tok, pKey);
                                  }
                                }}
                                className="cursor-pointer rounded px-0.5 hover:bg-primary/20"
                              >
                                {tok}
                              </span>
                            )
                          )}
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="glossary">
          <Card variant="glass" className="p-5">
            <div className="mb-4 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute start-3 top-3 size-4 text-muted-foreground" />
                <Input
                  value={glossarySearch}
                  onChange={(e) => setGlossarySearch(e.target.value)}
                  placeholder="جستجو در واژه‌نامه..."
                  className="ps-9"
                />
              </div>
              <Select
                value={glossaryFilterSec}
                onValueChange={(v) => setGlossaryFilterSec(v as "all" | "sec1" | "sec2")}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">هر دو بخش</SelectItem>
                  <SelectItem value="sec1">فقط بخش ۱</SelectItem>
                  <SelectItem value="sec2">فقط بخش ۲</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2.5 md:grid-cols-2">
              {filteredGlossary.map((g, idx) => (
                <div
                  key={`${g.en}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-background/35 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-en text-sm font-extrabold">
                        {g.en}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {g.pos}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs font-medium">{g.fa}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => tts.speak(g.en, "en-US")}
                    aria-label="تلفظ"
                  >
                    <Volume2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="raw">
          <div className="grid gap-4">
            {(["sec1", "sec2"] as const).map((secKey) => {
              const sec = SECTIONS[secKey];
              const enText = sec.paragraphs.map((p) => p.en).join("\n\n");
              const faText = sec.paragraphs.map((p) => p.fa).join("\n\n");
              return (
                <Card key={secKey} variant="glass" className="flex flex-col gap-3 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold">{sec.faTitle}</h3>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={async () => {
                          await navigator.clipboard?.writeText(enText);
                          notify.success("متن انگلیسی کپی شد");
                        }}
                      >
                        <Copy className="size-3.5" />
                        کپی انگلیسی
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={async () => {
                          await navigator.clipboard?.writeText(faText);
                          notify.success("متن فارسی کپی شد");
                        }}
                      >
                        <Copy className="size-3.5" />
                        کپی فارسی
                      </Button>
                    </div>
                  </div>
                  <p
                    dir="ltr"
                    className="font-en rounded-xl bg-background/35 p-3 text-left text-xs leading-6 whitespace-pre-wrap"
                  >
                    {enText}
                  </p>
                  <p className="rounded-xl bg-background/35 p-3 text-xs leading-6 whitespace-pre-wrap">
                    {faText}
                  </p>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="quiz">
          <QuizAndGamesTab
            initialSubtab={
              activeTab === "vocab" ? "vocab" : activeTab === "spelling" ? "spelling" : "quiz"
            }
          />
        </TabsContent>

        <TabsContent value="nightly">
          <NightlyReviewTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
