"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Maximize2,
  Printer,
  Search,
  Square,
  Volume2,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { ARTICLE_DATA, SECTION_TITLES } from "@/content/girl/oil-disputes/articleData";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { useSpeechTts } from "./useSpeechTts";

const ORDERED_SECTION_IDS = [
  "sec-intro",
  "sec-abstract",
  "sec-text",
  "sec-fulltranslation",
  "sec-speech",
  "sec-qa",
  "sec-analysis",
  "sec-laws",
  "sec-pillars",
  "sec-findings",
  "sec-pres",
  "sec-refs",
] as const;

type OilSectionId = (typeof ORDERED_SECTION_IDS)[number];

export function OilDisputesApp() {
  const { notify } = useNotice();
  const tts = useSpeechTts();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);

  const oilState = state?.girlLegacyModules?.oilDisputes ?? {
    readSections: [],
    completedSections: [],
    bookmarks: [],
    notesBySection: {},
  };

  const [activeSec, setActiveSec] = useState<OilSectionId>(
    (oilState.lastSection as OilSectionId) || "sec-intro"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [jumpHighlight, setJumpHighlight] = useState(false);
  const [footnoteFilter, setFootnoteFilter] = useState<string>("all");
  const [slideIndex, setSlideIndex] = useState(0);
  const slideContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    updateState(
      (prev) => ({
        ...prev,
        lastStudyContext: {
          label: `مقاله نفتی (${SECTION_TITLES[activeSec] ?? activeSec})`,
          route: "/girl/courses?module=oil-disputes",
          timestamp: new Date().toISOString(),
        },
        girlLegacyModules: {
          ...prev.girlLegacyModules!,
          oilDisputes: {
            ...prev.girlLegacyModules!.oilDisputes,
            lastSection: activeSec,
          },
        },
      }),
      true
    );
  }, [activeSec]); // eslint-disable-line react-hooks/exhaustive-deps

  function jumpToSection(id: OilSectionId) {
    setActiveSec(id);
    setJumpHighlight(true);
    setTimeout(() => setJumpHighlight(false), 5000);
  }

  function toggleProgressFlag(
    listKey: "readSections" | "completedSections" | "bookmarks",
    id: string
  ) {
    updateState((prev) => {
      const cur = prev.girlLegacyModules!.oilDisputes[listKey];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return {
        ...prev,
        girlLegacyModules: {
          ...prev.girlLegacyModules!,
          oilDisputes: {
            ...prev.girlLegacyModules!.oilDisputes,
            [listKey]: next,
          },
        },
      };
    });
  }

  function saveSectionNote(secId: string, note: string) {
    updateState((prev) => ({
      ...prev,
      girlLegacyModules: {
        ...prev.girlLegacyModules!,
        oilDisputes: {
          ...prev.girlLegacyModules!.oilDisputes,
          notesBySection: {
            ...prev.girlLegacyModules!.oilDisputes.notesBySection,
            [secId]: note,
          },
        },
      },
    }));
  }

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: Array<{ secId: OilSectionId; label: string; snippet: string }> = [];

    const checkText = (secId: OilSectionId, text: string) => {
      const idx = text.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 35);
        hits.push({
          secId,
          label: SECTION_TITLES[secId] ?? secId,
          snippet: text.slice(start, idx + q.length + 60),
        });
      }
    };

    checkText("sec-intro", `${ARTICLE_DATA.meta.en_title} ${ARTICLE_DATA.meta.fa_title}`);
    checkText("sec-abstract", `${ARTICLE_DATA.abstract.en} ${ARTICLE_DATA.abstract.fa}`);
    ARTICLE_DATA.englishSections.forEach((s) =>
      checkText("sec-text", `${s.title} ${s.paragraphs.join(" ")}`)
    );
    ARTICLE_DATA.persianSections.forEach((s) =>
      checkText("sec-fulltranslation", `${s.title} ${s.paragraphs.join(" ")}`)
    );
    ARTICLE_DATA.speech.forEach((s) => checkText("sec-speech", `${s.section} ${s.text}`));
    ARTICLE_DATA.qa.forEach((s) => checkText("sec-qa", `${s.q} ${s.a}`));
    ARTICLE_DATA.legalInstruments.forEach((s) =>
      checkText("sec-laws", `${s.name} ${s.legal_desc}`)
    );
    ARTICLE_DATA.fivePillars.forEach((s) =>
      checkText("sec-pillars", `${s.fa_title} ${s.analysis}`)
    );
    ARTICLE_DATA.findings.forEach((s) => checkText("sec-findings", `${s.title} ${s.text}`));
    ARTICLE_DATA.notes.forEach((s) => checkText("sec-refs", `${s.text} ${s.fa_text}`));

    return hits.slice(0, 12);
  }, [searchQuery]);

  const filteredNotes = useMemo(() => {
    if (footnoteFilter === "all") return ARTICLE_DATA.notes;
    if (footnoteFilter === "crossref") return ARTICLE_DATA.notes.filter((n) => n.isCrossRef);
    return ARTICLE_DATA.notes.filter((n) => n.category === footnoteFilter);
  }, [footnoteFilter]);

  function downloadFullTranslationTxt() {
    const lines = [
      ARTICLE_DATA.meta.fa_title,
      ARTICLE_DATA.meta.en_title,
      ARTICLE_DATA.meta.author_fa,
      "",
      ...ARTICLE_DATA.persianSections.flatMap((sec) => [
        `=== ${sec.title} (${sec.page}) ===`,
        ...sec.paragraphs,
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "oil-disputes-full-translation-fa.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify.success("فایل TXT ترجمه کامل دانلود شد");
  }

  async function copyText(txt: string) {
    await navigator.clipboard?.writeText(txt);
    notify.success("متن کپی شد");
  }

  const currentSlide = ARTICLE_DATA.presentation[slideIndex] ?? ARTICLE_DATA.presentation[0];

  return (
    <div className="flex flex-col gap-4" data-testid="girl-oil-disputes-app">
      {/* Header + Search + TTS Bar */}
      <Card variant="glass" className="p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Badge className="mb-1.5">سامانه مطالعه ۱۲ بخشی مقاله پژوهشی</Badge>
            <h2 className="text-lg font-extrabold md:text-xl">{ARTICLE_DATA.meta.fa_title}</h2>
            <p dir="ltr" className="font-en mt-0.5 text-left text-xs text-muted-foreground">
              {ARTICLE_DATA.meta.en_title}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              مطالعه‌شده: {toPersianDigits(oilState.completedSections.length)} /{" "}
              {toPersianDigits(ARTICLE_DATA.englishSections.length)}
            </Badge>
            <Badge variant="outline">نشان‌شده: {toPersianDigits(oilState.bookmarks.length)}</Badge>
          </div>
        </div>

        {/* Search & TTS controls */}
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-3 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی سراسری در تمام ۱۲ بخش مقاله، قوانین و پانویس‌ها..."
              className="ps-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tts.voices.length > 0 && (
              <Select value={tts.selectedVoiceURI} onValueChange={tts.setSelectedVoiceURI}>
                <SelectTrigger className="h-9 w-40 text-xs">
                  <SelectValue placeholder="انتخاب صدا" />
                </SelectTrigger>
                <SelectContent>
                  {tts.voices.slice(0, 10).map((v) => (
                    <SelectItem key={v.voiceURI} value={v.voiceURI}>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="flex w-28 items-center gap-2">
              <span className="text-[11px] whitespace-nowrap">سرعت:</span>
              <Slider
                value={[Math.round(tts.rate * 100)]}
                min={70}
                max={140}
                step={5}
                onValueChange={(v) => tts.setRate((v[0] ?? 95) / 100)}
              />
            </div>
            {tts.speaking && (
              <Button variant="destructive" size="xs" onClick={tts.stop}>
                <Square className="size-3.5" />
                توقف صوت
              </Button>
            )}
          </div>
        </div>

        {searchHits.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5 rounded-xl border border-border/60 bg-background/40 p-3">
            <p className="text-xs font-extrabold">نتایج جستجو (کلیک برای پرش):</p>
            {searchHits.map((h, i) => (
              <Button
                key={i}
                variant="ghost"
                size="xs"
                onClick={() => jumpToSection(h.secId)}
                className="h-auto justify-start gap-2 py-1 text-right text-xs whitespace-normal"
              >
                <Badge variant="secondary">{h.label}</Badge>
                <span className="truncate opacity-85">{h.snippet}...</span>
              </Button>
            ))}
          </div>
        )}
      </Card>

      {/* 12-Section Navigation Pills */}
      <div className="flex flex-wrap gap-1.5">
        {ORDERED_SECTION_IDS.map((secId, idx) => (
          <Button
            key={secId}
            variant={activeSec === secId ? "gradient" : "glass"}
            size="xs"
            onClick={() => setActiveSec(secId)}
            className="text-xs font-bold"
          >
            <span>{toPersianDigits(idx + 1)}.</span>
            <span>{SECTION_TITLES[secId]}</span>
          </Button>
        ))}
      </div>

      {/* Active Section Content */}
      <div className={jumpHighlight ? "ring-2 ring-primary rounded-2xl transition-all" : ""}>
        {activeSec === "sec-intro" && (
          <Card variant="glass" className="flex flex-col gap-4 p-5">
            <h3 className="text-lg font-extrabold">{ARTICLE_DATA.meta.fa_title}</h3>
            <p dir="ltr" className="font-en text-left text-sm font-semibold">
              {ARTICLE_DATA.meta.en_title}
            </p>
            <div className="grid gap-3 md:grid-cols-2 text-xs leading-6">
              <div className="rounded-xl bg-background/35 p-3.5">
                <p className="font-extrabold">نویسنده:</p>
                <p>{ARTICLE_DATA.meta.author_fa}</p>
                <p className="mt-2 text-muted-foreground">{ARTICLE_DATA.meta.author_note_fa}</p>
              </div>
              <div className="rounded-xl bg-background/35 p-3.5">
                <p className="font-extrabold">مشخصات انتشار:</p>
                <p>{ARTICLE_DATA.meta.journal}</p>
                <p>
                  {ARTICLE_DATA.meta.volume_issue} • {ARTICLE_DATA.meta.pages} •{" "}
                  {ARTICLE_DATA.meta.published_online} • ISSN: {ARTICLE_DATA.meta.issn}
                </p>
                <p className="mt-2 font-bold">{ARTICLE_DATA.meta.access_status_title}</p>
                <p className="text-muted-foreground">{ARTICLE_DATA.meta.access_status_body}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="xs"
                onClick={() => void copyText(ARTICLE_DATA.meta.citation_apa)}
              >
                <Copy className="size-3.5" />
                کپی استناد APA
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => void copyText(ARTICLE_DATA.meta.citation_fa)}
              >
                <Copy className="size-3.5" />
                کپی استناد فارسی
              </Button>
            </div>
          </Card>
        )}

        {activeSec === "sec-abstract" && (
          <Card variant="glass" className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">چکیده و کلیدواژه‌ها</h3>
              <Button
                variant="outline"
                size="xs"
                onClick={() => tts.speak(ARTICLE_DATA.abstract.en, "en-US")}
              >
                <Volume2 className="size-3.5" />
                خواندن چکیده انگلیسی
              </Button>
            </div>
            <p className="rounded-xl bg-background/35 p-4 text-sm leading-7">
              {ARTICLE_DATA.abstract.fa}
            </p>
            <p
              dir="ltr"
              className="font-en rounded-xl bg-background/35 p-4 text-left text-sm leading-7"
            >
              {ARTICLE_DATA.abstract.en}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ARTICLE_DATA.abstract.keywords_fa.map((kw, i) => (
                <Badge key={i} variant="secondary">
                  {kw}
                </Badge>
              ))}
              {ARTICLE_DATA.abstract.keywords_en.map((kw, i) => (
                <Badge key={`en-${i}`} variant="outline" dir="ltr">
                  {kw}
                </Badge>
              ))}
            </div>
          </Card>
        )}

        {activeSec === "sec-text" && (
          <div className="flex flex-col gap-4">
            {ARTICLE_DATA.englishSections.map((enSec, idx) => {
              const faSec = ARTICLE_DATA.persianSections[idx];
              const isDone = oilState.completedSections.includes(enSec.id);
              const isBookmarked = oilState.bookmarks.includes(enSec.id);
              return (
                <Card key={enSec.id} variant="glass" className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                    <div>
                      <Badge variant="secondary" className="mb-1">
                        {enSec.page} • {enSec.badgeLabel}
                      </Badge>
                      <h4 className="text-sm font-extrabold">{faSec?.title || enSec.title}</h4>
                      <p dir="ltr" className="font-en text-left text-xs text-muted-foreground">
                        {enSec.title}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => tts.speak(enSec.paragraphs.join(" "), "en-US")}
                      >
                        <Volume2 className="size-3.5" />
                        پخش صوتی
                      </Button>
                      <Button
                        variant={isBookmarked ? "default" : "outline"}
                        size="xs"
                        onClick={() => toggleProgressFlag("bookmarks", enSec.id)}
                      >
                        <Bookmark className="size-3.5" />
                        نشان
                      </Button>
                      <Button
                        variant={isDone ? "gradient" : "outline"}
                        size="xs"
                        onClick={() => toggleProgressFlag("completedSections", enSec.id)}
                      >
                        <CheckCircle2 className="size-3.5" />
                        {isDone ? "مطالعه‌شده" : "علامت مطالعه"}
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="flex flex-col gap-2.5">
                      {faSec?.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="rounded-xl bg-background/30 p-3 text-sm leading-7">
                          {p}
                        </p>
                      ))}
                    </div>
                    <div dir="ltr" className="font-en flex flex-col gap-2.5 text-left">
                      {enSec.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="rounded-xl bg-background/30 p-3 text-sm leading-7">
                          {p}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="pt-1">
                    <Label className="mb-1 block text-xs font-bold">
                      یادداشت شخصی روی این بخش:
                    </Label>
                    <Textarea
                      rows={2}
                      value={oilState.notesBySection[enSec.id] ?? ""}
                      onChange={(e) => saveSectionNote(enSec.id, e.target.value)}
                      placeholder="خلاصه یا نکته کلیدی این بخش را بنویس..."
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {activeSec === "sec-fulltranslation" && (
          <Card variant="glass" className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">ترجمه کامل فارسی مقاله</h3>
              <Button variant="gradient" size="sm" onClick={downloadFullTranslationTxt}>
                <Download className="size-4" />
                دانلود فایل متنی (.txt)
              </Button>
            </div>
            {ARTICLE_DATA.persianSections.map((sec) => (
              <div key={sec.id} className="rounded-xl border border-border/50 bg-background/30 p-4">
                <h4 className="mb-2 text-sm font-extrabold">
                  {sec.title} ({sec.page})
                </h4>
                <div className="flex flex-col gap-2 text-sm leading-7">
                  {sec.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        )}

        {activeSec === "sec-speech" && (
          <div className="flex flex-col gap-3">
            {ARTICLE_DATA.speech.map((sp, i) => (
              <Card key={i} variant="glass" className="p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-extrabold">{sp.section}</h4>
                  <Badge variant="secondary">{sp.duration}</Badge>
                </div>
                <p className="text-sm leading-7">{sp.text}</p>
              </Card>
            ))}
          </div>
        )}

        {activeSec === "sec-qa" && (
          <Card variant="glass" className="p-5">
            <h3 className="mb-3 text-base font-extrabold">پرسش و پاسخ‌های کلیدی</h3>
            <Accordion type="single" collapsible className="w-full">
              {ARTICLE_DATA.qa.map((item, idx) => (
                <AccordionItem key={idx} value={`qa-${idx}`}>
                  <AccordionTrigger className="text-right text-sm font-bold">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-7">
                    <p>{item.a}</p>
                    <Badge variant="outline" className="mt-2">
                      {item.ref}
                    </Badge>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Card>
        )}

        {activeSec === "sec-analysis" && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 md:grid-cols-2">
              {ARTICLE_DATA.methodology.cards.map((c, i) => (
                <Card key={i} variant="glass" className="p-4">
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="mt-1 text-sm font-extrabold">{c.val}</p>
                  <p className="mt-1.5 text-xs leading-6">{c.desc}</p>
                </Card>
              ))}
            </div>
            <Card variant="glass" className="border-amber-400/60 p-4 text-xs leading-6">
              {ARTICLE_DATA.methodology.distinction_warning}
            </Card>
            <div className="grid gap-3 md:grid-cols-2">
              {ARTICLE_DATA.foundations.map((f, i) => (
                <Card key={i} variant="glass" className="p-4">
                  <Badge variant="secondary" className="mb-1.5">
                    {f.badgeLabel}
                  </Badge>
                  <h4 className="text-sm font-extrabold">{f.title}</h4>
                  <p className="mt-1.5 text-xs leading-6">{f.body}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">{f.refs}</p>
                </Card>
              ))}
            </div>
          </div>
        )}

        {activeSec === "sec-laws" && (
          <div className="grid gap-4 md:grid-cols-2">
            {ARTICLE_DATA.legalInstruments.map((law) => (
              <Card key={law.id} variant="glass" className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{law.badgeLabel}</Badge>
                  <Badge variant="outline">{law.noteRef}</Badge>
                </div>
                <h4 className="text-sm font-extrabold">{law.name}</h4>
                <p className="text-xs text-muted-foreground">{law.type}</p>
                <p className="text-xs leading-6">{law.legal_desc}</p>
                <p className="text-xs leading-6">
                  <strong>هدف:</strong> {law.purpose}
                </p>
                <p className="text-xs leading-6">
                  <strong>ارتباط نفتی:</strong> {law.petroleum_link}
                </p>
              </Card>
            ))}
          </div>
        )}

        {activeSec === "sec-pillars" && (
          <div className="grid gap-4 md:grid-cols-2">
            {ARTICLE_DATA.fivePillars.map((p) => (
              <Card key={p.id} variant="glass" className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between">
                  <Badge>{p.num}</Badge>
                  <Badge variant="secondary">{p.badgeLabel}</Badge>
                </div>
                <h4 className="text-sm font-extrabold">{p.fa_title}</h4>
                <p dir="ltr" className="font-en text-left text-xs text-muted-foreground">
                  {p.en_title}
                </p>
                <p className="text-xs leading-6">{p.article_basis}</p>
                <ul className="list-disc space-y-1 ps-4 text-xs leading-6">
                  {p.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
                <p className="rounded-lg bg-background/35 p-2.5 text-xs leading-6">{p.analysis}</p>
              </Card>
            ))}
          </div>
        )}

        {activeSec === "sec-findings" && (
          <div className="grid gap-3 md:grid-cols-2">
            {ARTICLE_DATA.findings.map((f, i) => (
              <Card key={i} variant="glass" className="p-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <Badge>{f.num}</Badge>
                  <Badge variant="outline">{f.badgeLabel}</Badge>
                </div>
                <h4 className="text-sm font-extrabold">{f.title}</h4>
                <p className="mt-1.5 text-xs leading-6">{f.text}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{f.ref}</p>
              </Card>
            ))}
          </div>
        )}

        {activeSec === "sec-pres" && currentSlide && (
          <div ref={slideContainerRef}>
            <Card variant="glass" className="flex flex-col gap-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge>{currentSlide.num}</Badge>
                  <Badge variant="secondary">{currentSlide.duration}</Badge>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => void slideContainerRef.current?.requestFullscreen?.()}
                  >
                    <Maximize2 className="size-3.5" />
                    تمام‌صفحه
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => window.print()}>
                    <Printer className="size-3.5" />
                    چاپ اسلایدها
                  </Button>
                </div>
              </div>

              <h3 className="text-lg font-extrabold">{currentSlide.title}</h3>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-7">
                {currentSlide.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
              <div className="rounded-xl bg-background/40 p-3.5 text-xs leading-6">
                <strong>یادداشت ارائه‌دهنده:</strong> {currentSlide.speakerNotes}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="glass"
                  size="sm"
                  disabled={slideIndex === 0}
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronRight className="size-4" />
                  اسلاید قبلی
                </Button>
                <span className="text-xs font-bold">
                  {toPersianDigits(slideIndex + 1)} از{" "}
                  {toPersianDigits(ARTICLE_DATA.presentation.length)}
                </span>
                <Button
                  variant="glass"
                  size="sm"
                  disabled={slideIndex >= ARTICLE_DATA.presentation.length - 1}
                  onClick={() =>
                    setSlideIndex((i) => Math.min(ARTICLE_DATA.presentation.length - 1, i + 1))
                  }
                >
                  اسلاید بعدی
                  <ChevronLeft className="size-4" />
                </Button>
              </div>
            </Card>
          </div>
        )}

        {activeSec === "sec-refs" && (
          <Card variant="glass" className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">
                پانویس‌ها و ارجاعات ({toPersianDigits(filteredNotes.length)} مورد)
              </h3>
              <Select value={footnoteFilter} onValueChange={setFootnoteFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه پانویس‌ها</SelectItem>
                  <SelectItem value="legal">قوانین و اسناد حقوقی</SelectItem>
                  <SelectItem value="academic">منابع دانشگاهی</SelectItem>
                  <SelectItem value="crossref">ارجاعات متقابل (Ibid.)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              {filteredNotes.map((note) => (
                <div key={note.n} className="rounded-xl bg-background/35 p-3 text-xs leading-6">
                  <div className="mb-1 flex items-center gap-2">
                    <Badge>پانویس {toPersianDigits(note.n)}</Badge>
                    <Badge variant="outline">صفحه {toPersianDigits(note.page)}</Badge>
                    {note.isCrossRef && <Badge variant="secondary">ارجاع متقابل</Badge>}
                  </div>
                  <p dir="ltr" className="font-en text-left font-medium">
                    {note.text}
                  </p>
                  <p className="mt-1 text-muted-foreground">{note.fa_text}</p>
                  {note.resolvedRef && (
                    <p className="mt-1 font-semibold text-primary">{note.resolvedRef}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
