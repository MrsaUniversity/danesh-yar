import allWordsDictJson from "./allWordsDict.json";
import configJson from "./config.json";
import faPhraseMapJson from "./faPhraseMap.json";
import glossaryJson from "./glossary.json";
import questionBankJson from "./questionBank.json";
import sectionsJson from "./sections.json";
import spellingWordsJson from "./spellingWords.json";

export interface TradeLawParagraph {
  id: number;
  label: string;
  en: string;
  fa: string;
}

export interface TradeLawSection {
  id: "sec1" | "sec2";
  badge: string;
  faTitle: string;
  enTitle: string;
  ttsIntro: string;
  paragraphs: TradeLawParagraph[];
}

export interface GlossaryEntry {
  sec: "sec1" | "sec2";
  p: number;
  en: string;
  pos: string;
  fa: string;
}

export interface WordDictEntry {
  en: string;
  pos: string;
  fa: string;
}

export interface QuizBankQuestion {
  id: string;
  diff: "easy" | "medium" | "hard";
  prompt: string;
  enTerm?: string;
  options: string[];
  correct: number;
  exp: string;
}

export interface SpellingWordEntry {
  sec: "sec1" | "sec2";
  word: string;
  fa: string;
  pos: string;
}

export const SECTIONS = sectionsJson as Record<"sec1" | "sec2", TradeLawSection>;
export const GLOSSARY = glossaryJson as GlossaryEntry[];
export const ALL_WORDS_DICT = allWordsDictJson as Record<string, WordDictEntry>;
export const FA_PHRASE_MAP = faPhraseMapJson as Record<string, string[]>;
export const QUESTION_BANK = questionBankJson as Record<
  "sec1" | "sec2",
  Record<"A" | "B" | "C", QuizBankQuestion[]>
>;
export const SPELLING_WORDS = spellingWordsJson as SpellingWordEntry[];

export const TRADE_LAW_CONFIG = configJson as {
  chapterLabels: Record<"sec1" | "sec2" | "all", string>;
  versionLabels: Record<"A" | "B" | "C", string>;
  diffConfig: Record<
    "easy" | "medium" | "hard",
    { label: string; cls: string; time: number; points: number }
  >;
  spDiffMeta: Record<
    "easy" | "medium" | "hard",
    { label: string; cls: string; time: number; points: number[] }
  >;
  srsStageLabels: string[];
  defaultSrsIntervals: number[];
  stopWords: Record<string, number>;
};
