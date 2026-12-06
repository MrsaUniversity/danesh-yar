export type PanelType = "girl" | "boy";
export type ThemeMode = "light" | "night";

export type SectionId =
  | "dashboard"
  | "calendar"
  | "tasks"
  | "courses"
  | "notes"
  | "flashcards"
  | "exams"
  | "special"
  | "timer"
  | "goals"
  | "journal"
  | "reports"
  | "preview"
  | "settings";

export interface SectionConfig {
  id: SectionId;
  slug: string;
  label: string;
  icon: string;
  description: string;
}

export interface AccentPreset {
  id: string;
  label: string;
  primary: string;
  accent: string;
}

export interface PanelThemeConfig {
  panel: PanelType;
  displayName: string;
  userDisplayName: string;
  defaultMode: ThemeMode;
  tagline: string;
  greeting: string;
  greetingEmoji: "flower" | "rocket";
  subtitle: string;
  pillText: string;
  quoteText: string;
  quoteSubtext: string;
  decorationStyle: "bows" | "code-glyphs";
  heroImage: string;
  heroImageAlt: string;
  gradCapImage: string;
  timerMascotImage: string;
  timerMascotAlt: string;
  notebookImage: string;
  flashcardsImage: string;
  courseCards: Array<{
    id: string;
    title: string;
    subtitle: string;
    image: string;
    imageAlt: string;
    hrefSlug: string;
  }>;
  sections: SectionConfig[];
  accentPresets: AccentPreset[];
  defaultExamTitle: string;
}
