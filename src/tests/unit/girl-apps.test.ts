import { describe, expect, it } from "vitest";
import {
  applyTradeLawSrsReview,
  buildNightlyReviewPlan,
  buildParagraphPracticeQuestions,
  getPersianHighlightPhrases,
  lookupWordEntry,
  normalizeTradeLawSrs,
} from "@/components/girl-apps/trade-law/engines";
import { ARTICLE_DATA } from "@/content/girl/oil-disputes/articleData";
import { GLOSSARY, QUESTION_BANK, SECTIONS, SPELLING_WORDS } from "@/content/girl/trade-law";

describe("Girl Legacy Modules Content & Engines", () => {
  it("loads complete verbatim petroleum disputes dataset", () => {
    expect(ARTICLE_DATA.meta.en_title.length).toBeGreaterThan(20);
    expect(ARTICLE_DATA.englishSections.length).toBe(15);
    expect(ARTICLE_DATA.persianSections.length).toBe(15);
    expect(ARTICLE_DATA.notes.length).toBe(44);
    expect(ARTICLE_DATA.presentation.length).toBe(7);
    expect(ARTICLE_DATA.qa.length).toBe(9);
  });

  it("loads complete verbatim trade law dataset", () => {
    expect(SECTIONS.sec1.paragraphs.length).toBe(4);
    expect(SECTIONS.sec2.paragraphs.length).toBe(5);
    expect(GLOSSARY.length).toBe(120);
    expect(SPELLING_WORDS.length).toBe(78);
    expect(QUESTION_BANK.sec1.A.length).toBeGreaterThan(0);
  });

  it("looks up words cleanly with punctuation & plural handling", () => {
    const firstGloss = GLOSSARY[0]!;
    const hit = lookupWordEntry(`"${firstGloss.en},"`);
    expect(hit).not.toBeNull();
    expect(hit?.fa).toBeTruthy();

    const phrases = getPersianHighlightPhrases(firstGloss.en);
    expect(Array.isArray(phrases)).toBe(true);
    expect(phrases.length).toBeGreaterThan(0);
  });

  it("generates all 4 paragraph practice exercise types", () => {
    const qs = buildParagraphPracticeQuestions("sec1", 1);
    expect(qs.length).toBeGreaterThan(4);
    const types = new Set(qs.map((q) => q.type));
    expect(types.has("vocab_mc")).toBe(true);
    expect(types.has("fill_blank")).toBe(true);
    expect(types.has("sentence_accuracy")).toBe(true);
    expect(types.has("reconstruction")).toBe(true);
  });

  it("advances and resets Trade Law spaced-repetition intervals accurately", () => {
    const vocab = GLOSSARY[0]!;
    const now = 1_760_000_000_000;
    let srs = normalizeTradeLawSrs(undefined);

    srs = applyTradeLawSrsReview(srs, vocab, true, now);
    const key = vocab.en.toLowerCase().trim();
    expect(srs.items[key]?.status).toBe("learning");
    expect(srs.items[key]?.intervalIndex).toBe(1);
    expect(srs.items[key]?.correctCount).toBe(1);

    srs = applyTradeLawSrsReview(srs, vocab, true, now + 1000);
    expect(srs.items[key]?.status).toBe("review");
    expect(srs.items[key]?.consecutiveCorrect).toBe(2);

    srs = applyTradeLawSrsReview(srs, vocab, false, now + 2000);
    expect(srs.items[key]?.status).toBe("difficult");
    expect(srs.items[key]?.intervalIndex).toBe(0);
    expect(srs.items[key]?.consecutiveCorrect).toBe(0);
    expect(srs.items[key]?.incorrectCount).toBe(1);
  });

  it("builds 3-stage nightly review plan from studied paragraphs", () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const srs = normalizeTradeLawSrs(undefined);
    const progress = {
      sec1_1: { done: true, date: "2026-12-01" },
      sec2_1: { done: true, date: "2026-12-02" },
      sec2_2: { done: true, date: todayStr },
    };
    const plan = buildNightlyReviewPlan(progress, srs);
    expect(plan.stages.map((s) => s.num)).toEqual([1, 2, 3]);
    expect(plan.questions.length).toBeGreaterThan(0);
    expect(plan.questions.some((q) => q.stage === 1)).toBe(true);
    expect(plan.questions.some((q) => q.stage === 2)).toBe(true);
    expect(plan.questions.some((q) => q.stage === 3)).toBe(true);
  });
});
