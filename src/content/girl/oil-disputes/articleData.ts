import rawData from "./articleData.json";

export interface OilArticleMeta {
  en_title: string;
  fa_title: string;
  author_en: string;
  author_fa: string;
  author_note_en: string;
  author_note_fa: string;
  affiliation_fa: string;
  affiliation_en: string;
  author_profile_url: string;
  orcid: string;
  journal: string;
  volume_issue: string;
  pages: string;
  published_online: string;
  issn: string;
  doi: string;
  publisher_url: string;
  icc_2025_url: string;
  citation_apa: string;
  citation_fa: string;
  access_status_title: string;
  access_status_body: string;
}

export interface OilTextSection {
  id: string;
  title: string;
  page: string;
  badge: string;
  badgeLabel: string;
  paragraphs: string[];
}

export interface OilFoundationItem {
  title: string;
  badge: string;
  badgeLabel: string;
  refs: string;
  body: string;
}

export interface OilLegalInstrument {
  id: string;
  name: string;
  type: string;
  noteRef: string;
  url: string;
  badge: string;
  badgeLabel: string;
  legal_desc: string;
  purpose: string;
  scope: string;
  petroleum_link: string;
}

export interface OilPillar {
  num: string;
  id: string;
  en_title: string;
  fa_title: string;
  badge: string;
  badgeLabel: string;
  article_basis: string;
  details: string[];
  analysis: string;
}

export interface OilFinding {
  num: string;
  title: string;
  ref: string;
  badge: string;
  badgeLabel: string;
  text: string;
}

export interface OilSlide {
  num: string;
  title: string;
  duration: string;
  points: string[];
  speakerNotes: string;
}

export interface OilSpeechSection {
  section: string;
  duration: string;
  text: string;
}

export interface OilQAItem {
  q: string;
  a: string;
  ref: string;
}

export interface OilFootnote {
  n: number;
  page: number;
  text: string;
  fa_text: string;
  url: string;
  category: string;
  isCrossRef: boolean;
  resolvedRef: string;
  statusNote: string;
}

export interface OilArticleData {
  meta: OilArticleMeta;
  abstract: {
    en: string;
    fa: string;
    keywords_en: string[];
    keywords_fa: string[];
  };
  englishSections: OilTextSection[];
  persianSections: OilTextSection[];
  foundations: OilFoundationItem[];
  methodology: {
    cards: Array<{ label: string; val: string; desc: string }>;
    distinction_warning: string;
  };
  legalInstruments: OilLegalInstrument[];
  iccOptions: unknown[];
  fivePillars: OilPillar[];
  findings: OilFinding[];
  presentation: OilSlide[];
  speech: OilSpeechSection[];
  qa: OilQAItem[];
  notes: OilFootnote[];
}

export const ARTICLE_DATA = rawData.articleData as OilArticleData;
export const SECTION_TITLES = rawData.sectionTitles as Record<string, string>;
