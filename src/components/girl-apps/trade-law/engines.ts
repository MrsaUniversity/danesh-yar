import {
  ALL_WORDS_DICT,
  FA_PHRASE_MAP,
  GLOSSARY,
  SECTIONS,
  TRADE_LAW_CONFIG,
  type GlossaryEntry,
  type WordDictEntry,
} from "@/content/girl/trade-law";

export interface SrsItemRecord {
  key: string;
  en: string;
  fa: string;
  pos: string;
  secId: "sec1" | "sec2";
  paraId: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: number | null;
  nextReviewAt: number | null;
  consecutiveCorrect: number;
  intervalIndex: number;
  status: "new" | "learning" | "review" | "difficult" | "mastered";
}

export interface TradeLawSrsStore {
  intervalsHours: number[];
  items: Record<string, SrsItemRecord>;
}

export function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function lookupWordEntry(rawWord: string): WordDictEntry | null {
  const clean = rawWord
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9-]+$/g, "")
    .toLowerCase()
    .trim();
  if (!clean) return null;
  if (ALL_WORDS_DICT[clean]) return ALL_WORDS_DICT[clean];
  const singular = clean.endsWith("s") ? clean.slice(0, -1) : "";
  if (singular && ALL_WORDS_DICT[singular]) return ALL_WORDS_DICT[singular];
  const gloss = GLOSSARY.find((g) => g.en.toLowerCase() === clean);
  if (gloss) return { en: gloss.en, pos: gloss.pos, fa: gloss.fa };
  return null;
}

export function getPersianHighlightPhrases(enWord: string): string[] {
  const key = enWord.toLowerCase().trim();
  if (FA_PHRASE_MAP[key]) return FA_PHRASE_MAP[key];
  const entry = lookupWordEntry(key);
  if (entry) {
    return entry.fa
      .split(/[،؛/()]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
  }
  return [];
}

export function splitEnSentences(paragraphText: string): string[] {
  const safe = String(paragraphText || "").replace(/e\.g\./g, "e__g__");
  return safe
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/e__g__/g, "e.g.").trim())
    .filter((s) => s.length > 12);
}

export function splitFaSentences(paragraphFa: string): string[] {
  return String(paragraphFa || "")
    .split(/(?<=[.!؟])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);
}

export function getPersianSentenceFor(
  secId: "sec1" | "sec2",
  paraId: number,
  enSentence: string
): string {
  const sec = SECTIONS[secId];
  const p = sec?.paragraphs.find((x) => x.id === paraId);
  if (!p) return "";
  const enSents = splitEnSentences(p.en);
  const faSents = splitFaSentences(p.fa);
  const target = enSentence.trim();
  const idx = enSents.findIndex((s) => s === target || s.includes(target));
  if (idx !== -1 && faSents[idx]) return faSents[idx]!;
  return p.fa;
}

export interface ReconToken {
  id: number;
  text: string;
  used: boolean;
}

export function tokenizeSentenceForRecon(sentence: string): ReconToken[] {
  const rawParts = sentence.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const part of rawParts) {
    if (part.length > 1 && part.endsWith(".") && !/^e\.g\.$/i.test(part)) {
      out.push(part.slice(0, -1));
      out.push(".");
    } else {
      out.push(part);
    }
  }
  return out.map((text, id) => ({ id, text, used: false }));
}

export function joinReconTokens(tokens: Array<{ text: string }>): string {
  let res = "";
  for (const t of tokens) {
    if (t.text === ".") {
      res += ".";
    } else {
      res += (res ? " " : "") + t.text;
    }
  }
  return res.trim();
}

export function generateSentenceDistractorsWithReasons(originalSentence: string): {
  distractors: string[];
  grammarNoteFa: string;
} {
  const variants: string[] = [];
  const reasons: string[] = [];

  const addIfValid = (candidate: string, reasonFa: string) => {
    if (candidate && candidate !== originalSentence && !variants.includes(candidate)) {
      variants.push(candidate);
      if (reasonFa && !reasons.includes(reasonFa)) reasons.push(reasonFa);
    }
  };

  const rules: Array<{ fn: (s: string) => string; reason: string }> = [
    {
      fn: (s) =>
        s
          .replace(/\bconstitutes\b/, "constitute")
          .replace(/\breflects\b/, "reflect")
          .replace(/\bremains\b/, "remain")
          .replace(/\bunderpins\b/, "underpin")
          .replace(/\brequires\b/, "require")
          .replace(/\braises\b/, "raise")
          .replace(/\bpermits\b/, "permit")
          .replace(/\bensures\b/, "ensure"),
      reason:
        "تطابق فعل با فاعل مفرد (Subject-Verb Agreement): در جمله اصلی فعل سوم‌شخص مفرد با s- آمده است.",
    },
    {
      fn: (s) =>
        s
          .replace(/\bserve\b/, "serves")
          .replace(/\baim\b/, "aims")
          .replace(/\ballow\b/, "allows")
          .replace(/\bchoose\b/, "chooses")
          .replace(/\brequire\b/, "requires")
          .replace(/\barise\b/, "arises")
          .replace(/\binclude\b/, "includes"),
      reason: "تطابق فعل با فاعل جمع: در جمله اصلی فاعل جمع است و فعل باید بدون s- بیاید.",
    },
    {
      fn: (s) => s.replace(/\bis\b/, "are").replace(/\bare\b/, "is"),
      reason: "تطابق فعل ربطی (is / are) با فاعل جمله.",
    },
    {
      fn: (s) =>
        s
          .replace(/\bfrom\b/, "for")
          .replace(/\bthrough\b/, "between")
          .replace(/\bbetween\b/, "among to"),
      reason: "کاربرد دقیق حرف اضافه در متون حقوقی.",
    },
    {
      fn: (s) =>
        s
          .replace(/\bto reduce\b/, "to reducing")
          .replace(/\bto select\b/, "to selecting")
          .replace(/\bto achieve\b/, "to achieving")
          .replace(/\bfor allocating\b/, "for allocate")
          .replace(/\bby creating\b/, "by create"),
      reason: "تفاوت مصدر با to و اسم مصدر (-ing) پس از حروف اضافه.",
    },
  ];

  for (const r of rules) {
    if (variants.length < 3) addIfValid(r.fn(originalSentence), r.reason);
  }

  const words = originalSentence.split(/\s+/);
  if (variants.length < 3 && words.length > 4) {
    addIfValid(originalSentence.replace(/\bthe\b/i, "a"), "کاربرد صحیح حرف تعریف معین (the).");
  }
  if (variants.length < 3 && words.length > 4) {
    addIfValid(originalSentence.replace(/\band\b/, "but also"), "کاربرد صحیح حرف ربط (and).");
  }
  if (variants.length < 3) {
    addIfValid(originalSentence.replace(/\bin\b/, "on"), "کاربرد صحیح حرف اضافه (in).");
  }

  return {
    distractors: variants.slice(0, 3),
    grammarNoteFa: reasons.length
      ? `چرا این جمله صحیح است؟\n• ${reasons.join("\n• ")}`
      : "این جمله دقیقاً مطابق ساختار دستوری و واژگانی متن اصلی پاراگراف است.",
  };
}

export interface PracticeQuestion {
  id: string;
  type: "vocab_mc" | "fill_blank" | "sentence_accuracy" | "reconstruction";
  typeLabel: string;
  instruction: string;
  prompt: string;
  isPromptEn?: boolean;
  isOptionsEn?: boolean;
  maskedSentence?: string;
  options?: string[];
  correctText?: string;
  targetSentence?: string;
  tokens?: ReconToken[];
  speakText?: string;
  faSentence?: string;
  grammarNoteFa?: string;
  vocabRef?: GlossaryEntry | null;
  explanation: string;
  stage?: number;
  stageName?: string;
  sourceLabel?: string;
}

function pickGlossaryDistractors(
  correct: GlossaryEntry,
  field: "fa" | "en",
  count: number
): string[] {
  const targetVal = field === "fa" ? correct.fa : correct.en;
  const pool = shuffleArr(
    GLOSSARY.filter(
      (g) =>
        g.en.toLowerCase() !== correct.en.toLowerCase() &&
        (field === "fa" ? g.fa !== targetVal : g.en !== targetVal)
    )
  );
  return pool.slice(0, count).map((g) => (field === "fa" ? g.fa : g.en));
}

function pickDictDistractors(correctWord: string, count: number): string[] {
  const low = correctWord.toLowerCase();
  const candidates = Object.keys(ALL_WORDS_DICT)
    .filter(
      (k) => k.length >= 4 && !TRADE_LAW_CONFIG.stopWords[k] && k !== low && !/[^a-z-]/.test(k)
    )
    .map((k) => ALL_WORDS_DICT[k]!.en);
  return shuffleArr(candidates).slice(0, count);
}

export function buildParagraphPracticeQuestions(
  secId: "sec1" | "sec2",
  paraId: number
): PracticeQuestion[] {
  const sec = SECTIONS[secId];
  const para = sec.paragraphs.find((p) => p.id === paraId);
  if (!para) return [];

  const questions: PracticeQuestion[] = [];
  const vocabList = GLOSSARY.filter((g) => g.sec === secId && g.p === paraId);
  const sentences = splitEnSentences(para.en);

  // 1. Vocabulary EN -> FA
  vocabList.slice(0, 4).forEach((v, i) => {
    const dist = pickGlossaryDistractors(v, "fa", 3);
    questions.push({
      id: `pp_v_${i}`,
      type: "vocab_mc",
      typeLabel: "۱. واژگان تخصصی",
      instruction: "معادل دقیق فارسی این واژه را انتخاب کنید:",
      prompt: v.en,
      isPromptEn: true,
      isOptionsEn: false,
      options: shuffleArr([v.fa, ...dist]),
      correctText: v.fa,
      speakText: v.en,
      vocabRef: v,
      explanation: `«${v.en}» به معنای «${v.fa}» است.`,
    });
  });

  // 2. Fill in the blank
  sentences.slice(0, 2).forEach((sent, i) => {
    const words = sent
      .replace(/[^A-Za-z-\s]/g, "")
      .split(/\s+/)
      .filter((w) => w.length >= 5 && !TRADE_LAW_CONFIG.stopWords[w.toLowerCase()]);
    const targetWord = words[Math.floor(words.length / 2)] || words[0];
    if (targetWord) {
      const masked = sent.replace(new RegExp(`\\b${targetWord}\\b`), "______");
      const dist = pickDictDistractors(targetWord, 3);
      questions.push({
        id: `pp_fb_${i}`,
        type: "fill_blank",
        typeLabel: "۲. جای‌خالی",
        instruction: "کلمه مناسب را برای تکمیل جمله انتخاب کنید:",
        prompt: "کدام واژه جای خالی را تکمیل می‌کند؟",
        maskedSentence: masked,
        isOptionsEn: true,
        options: shuffleArr([targetWord, ...dist]),
        correctText: targetWord,
        speakText: sent,
        faSentence: getPersianSentenceFor(secId, paraId, sent),
        explanation: `واژه صحیح در متن اصلی «${targetWord}» است.`,
      });
    }
  });

  // 3. Sentence accuracy
  sentences.slice(0, 2).forEach((origSent, i) => {
    const distObj = generateSentenceDistractorsWithReasons(origSent);
    if (distObj.distractors.length >= 2) {
      questions.push({
        id: `pp_sa_${i}`,
        type: "sentence_accuracy",
        typeLabel: "۳. درستی جمله",
        instruction: "کدام جمله از نظر دستوری و مطابق متن اصلی کاملاً صحیح است؟",
        prompt: "جمله صحیح را انتخاب کنید:",
        isOptionsEn: true,
        options: shuffleArr([origSent, ...distObj.distractors]),
        correctText: origSent,
        speakText: origSent,
        faSentence: getPersianSentenceFor(secId, paraId, origSent),
        grammarNoteFa: distObj.grammarNoteFa,
        explanation: `جمله اصلی پاراگراف: ${origSent}`,
      });
    }
  });

  // 4. Sentence reconstruction
  const shortest = [...sentences]
    .sort((a, b) => a.split(/\s+/).length - b.split(/\s+/).length)
    .slice(0, 2);
  shortest.forEach((origSent, i) => {
    let targetSent = origSent;
    if (origSent.split(/\s+/).length > 16) {
      const m = origSent.match(/^[^;—:]+?(?:,|;|\.)/);
      if (m && m[0].split(/\s+/).length >= 6 && m[0].split(/\s+/).length <= 16) {
        targetSent = m[0].trim();
      }
    }
    const tokens = tokenizeSentenceForRecon(targetSent);
    const shuffled = shuffleArr(tokens);
    questions.push({
      id: `pp_rec_${i}`,
      type: "reconstruction",
      typeLabel: "۴. بازسازی جمله",
      instruction: "کلمات درهم‌ریخته و نقطه (.) را به ترتیب صحیح بچینید تا جمله اصلی بازسازی شود:",
      prompt: "جمله زیر را مرتب کنید:",
      targetSentence: targetSent,
      tokens: shuffled,
      speakText: targetSent,
      faSentence: getPersianSentenceFor(secId, paraId, origSent),
      grammarNoteFa: "در چینش جمله انگلیسی به ترتیب «فاعل + فعل + مفعول/تکمیل‌کننده» دقت کنید.",
      explanation: `جمله صحیح: ${targetSent}`,
    });
  });

  return questions;
}

export function normalizeTradeLawSrs(raw: Record<string, unknown> | undefined): TradeLawSrsStore {
  const base: TradeLawSrsStore = {
    intervalsHours: [...TRADE_LAW_CONFIG.defaultSrsIntervals],
    items: {},
  };
  if (!raw || typeof raw !== "object") return base;
  const candidate = raw as Partial<TradeLawSrsStore>;
  if (Array.isArray(candidate.intervalsHours) && candidate.intervalsHours.length === 6) {
    base.intervalsHours = candidate.intervalsHours.map((n) => Number(n) || 0);
  }
  if (candidate.items && typeof candidate.items === "object") {
    base.items = { ...candidate.items };
  }
  return base;
}

export function applyTradeLawSrsReview(
  srs: TradeLawSrsStore,
  vocab: GlossaryEntry,
  isCorrect: boolean,
  nowMs: number = Date.now()
): TradeLawSrsStore {
  const key = vocab.en.toLowerCase().trim();
  const prev = srs.items[key] ?? {
    key,
    en: vocab.en,
    fa: vocab.fa,
    pos: vocab.pos,
    secId: vocab.sec,
    paraId: vocab.p,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
    consecutiveCorrect: 0,
    intervalIndex: 0,
    status: "new" as const,
  };

  let nextRec: SrsItemRecord;
  if (isCorrect) {
    const nextIdx = Math.min(prev.intervalIndex + 1, srs.intervalsHours.length - 1);
    const hrs = Number(srs.intervalsHours[nextIdx]) || 24;
    nextRec = {
      ...prev,
      correctCount: prev.correctCount + 1,
      consecutiveCorrect: prev.consecutiveCorrect + 1,
      intervalIndex: nextIdx,
      lastReviewedAt: nowMs,
      nextReviewAt: nowMs + hrs * 3600_000,
      status:
        nextIdx >= srs.intervalsHours.length - 1
          ? "mastered"
          : nextIdx >= 2
            ? "review"
            : "learning",
    };
  } else {
    const retryHrs = Math.min(Number(srs.intervalsHours[1]) || 6, 6);
    nextRec = {
      ...prev,
      incorrectCount: prev.incorrectCount + 1,
      consecutiveCorrect: 0,
      intervalIndex: 0,
      lastReviewedAt: nowMs,
      nextReviewAt: nowMs + retryHrs * 3600_000,
      status: "difficult",
    };
  }

  return {
    ...srs,
    items: {
      ...srs.items,
      [key]: nextRec,
    },
  };
}

export interface StudiedParaRecord {
  secId: "sec1" | "sec2";
  paraId: number;
  studiedDate: string;
}

export function buildNightlyReviewPlan(
  studyProgress: Record<string, unknown>,
  srs: TradeLawSrsStore
): { stages: Array<{ num: number; name: string }>; questions: PracticeQuestion[] } {
  const studied: StudiedParaRecord[] = [];
  for (const [k, v] of Object.entries(studyProgress)) {
    if (!v) continue;
    const [secId, paraStr] = k.split("_");
    if ((secId === "sec1" || secId === "sec2") && paraStr) {
      const studiedDate =
        typeof v === "object" && v !== null && "date" in v
          ? String((v as { date: string }).date)
          : new Date().toISOString().slice(0, 10);
      studied.push({ secId, paraId: Number(paraStr), studiedDate });
    }
  }
  if (studied.length === 0) return { stages: [], questions: [] };

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentLessonId = studied[studied.length - 1]!.secId;
  const currentLessonStudied = studied
    .filter((r) => r.secId === currentLessonId)
    .sort((a, b) => a.paraId - b.paraId);
  const prevLessonStudied = studied.filter((r) => r.secId !== currentLessonId);
  const todayParas = studied.filter((r) => r.studiedDate === todayStr);

  let stage1Paras: StudiedParaRecord[] = [];
  let stage2Paras: StudiedParaRecord[] = [];

  if (todayParas.length > 0) {
    const earlierInCur = currentLessonStudied.filter((r) => r.studiedDate !== todayStr);
    if (earlierInCur.length > 0) {
      stage1Paras = todayParas;
      stage2Paras = earlierInCur;
    } else if (currentLessonStudied.length > 1) {
      stage1Paras = [currentLessonStudied[currentLessonStudied.length - 1]!];
      stage2Paras = currentLessonStudied.slice(0, -1);
    } else {
      stage1Paras = [...currentLessonStudied];
    }
  } else {
    stage2Paras = [...currentLessonStudied];
  }

  const stage3Paras = [...prevLessonStudied];
  const stages: Array<{ num: number; name: string }> = [];
  const questions: PracticeQuestion[] = [];
  const usedKeys = new Set<string>();

  const pickVocab = (paras: StudiedParaRecord[], limit: number) => {
    const pool: GlossaryEntry[] = [];
    for (const pr of paras) {
      for (const g of GLOSSARY) {
        if (g.sec === pr.secId && g.p === pr.paraId && !usedKeys.has(g.en.toLowerCase())) {
          pool.push(g);
        }
      }
    }
    pool.sort((a, b) => {
      const ra = srs.items[a.en.toLowerCase()];
      const rb = srs.items[b.en.toLowerCase()];
      const sa = ra?.status === "difficult" ? 100 : 50;
      const sb = rb?.status === "difficult" ? 100 : 50;
      return sb - sa;
    });
    const chosen = pool.slice(0, limit);
    chosen.forEach((c) => usedKeys.add(c.en.toLowerCase()));
    return chosen;
  };

  if (stage1Paras.length > 0) {
    const s1 = pickVocab(stage1Paras, 5);
    if (s1.length > 0) {
      stages.push({ num: 1, name: "مرحله ۱: واژگان امروز" });
      s1.forEach((v, i) => {
        const dist = pickGlossaryDistractors(v, "fa", 3);
        questions.push({
          id: `nr_1_${i}`,
          type: "vocab_mc",
          typeLabel: "مرحله ۱",
          stage: 1,
          stageName: "مرحله ۱: واژگان امروز",
          sourceLabel: `${SECTIONS[v.sec].badge} · پاراگراف ${v.p}`,
          instruction: "معادل تخصصی فارسی این واژه را انتخاب کنید:",
          prompt: v.en,
          isPromptEn: true,
          options: shuffleArr([v.fa, ...dist]),
          correctText: v.fa,
          speakText: v.en,
          vocabRef: v,
          explanation: `${v.en} = ${v.fa}`,
        });
      });
    }
  }

  if (stage2Paras.length > 0) {
    const s2 = pickVocab(stage2Paras, 4);
    if (s2.length > 0) {
      stages.push({ num: 2, name: "مرحله ۲: پاراگراف‌های قبلی همین درس" });
      s2.forEach((v, i) => {
        const dist = pickGlossaryDistractors(v, "en", 3);
        questions.push({
          id: `nr_2_${i}`,
          type: "vocab_mc",
          typeLabel: "مرحله ۲",
          stage: 2,
          stageName: "مرحله ۲: پاراگراف‌های قبلی همین درس",
          sourceLabel: `${SECTIONS[v.sec].badge} · پاراگراف ${v.p}`,
          instruction: "معادل انگلیسی این اصطلاح فارسی را انتخاب کنید:",
          prompt: v.fa,
          isOptionsEn: true,
          options: shuffleArr([v.en, ...dist]),
          correctText: v.en,
          speakText: v.en,
          vocabRef: v,
          explanation: `${v.fa} = ${v.en}`,
        });
      });
    }
  }

  if (stage3Paras.length > 0) {
    const s3 = pickVocab(stage3Paras, 3);
    if (s3.length > 0) {
      stages.push({ num: 3, name: "مرحله ۳: درس‌های قبلی" });
      s3.forEach((v, i) => {
        const dist = pickGlossaryDistractors(v, "fa", 3);
        questions.push({
          id: `nr_3_${i}`,
          type: "vocab_mc",
          typeLabel: "مرحله ۳",
          stage: 3,
          stageName: "مرحله ۳: درس‌های قبلی",
          sourceLabel: `${SECTIONS[v.sec].badge} · پاراگراف ${v.p}`,
          instruction: "معادل تخصصی فارسی این واژه را انتخاب کنید:",
          prompt: v.en,
          isPromptEn: true,
          options: shuffleArr([v.fa, ...dist]),
          correctText: v.fa,
          speakText: v.en,
          vocabRef: v,
          explanation: `${v.en} = ${v.fa}`,
        });
      });
    }
  }

  return { stages, questions };
}
