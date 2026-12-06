import type { PanelType, SectionId } from "@/themes/types";

export const SCHEMA_VERSION = 1;

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "in_progress" | "done";

export interface StudyTask {
  id: string;
  title: string;
  description?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string; // ISO YYYY-MM-DD
  tags: string[];
  starred: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // ISO YYYY-MM-DD
  time?: string;
  category: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseResource {
  id: string;
  title: string;
  url: string;
  kind: "link" | "pdf" | "video" | "repo";
}

export interface CourseItem {
  id: string;
  title: string;
  code?: string;
  instructor?: string;
  progress: number;
  isIntegrated?: boolean;
  moduleSlug?: "trade-law" | "oil-disputes";
  resources: CourseResource[];
  updatedAt: string;
}

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  courseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  box: number;
  intervalHours: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt?: string;
  reps: number;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  description?: string;
  cards: FlashcardItem[];
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizAttempt {
  id: string;
  score: number;
  total: number;
  date: string;
  durationSec: number;
}

export interface QuizDeck {
  id: string;
  title: string;
  subject: string;
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  updatedAt: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  authors: string;
  year: string;
  source: string;
  citation: string;
  status: "reading" | "summarizing" | "drafting" | "done";
  deadline?: string;
  summary?: string;
  updatedAt: string;
}

export interface CodingProjectMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface CodingProjectBug {
  id: string;
  title: string;
  severity: "low" | "med" | "high";
  resolved: boolean;
}

export interface CodingProject {
  id: string;
  title: string;
  repoUrl?: string;
  stack: string[];
  status: "planning" | "active" | "review" | "done";
  milestones: CodingProjectMilestone[];
  bugs: CodingProjectBug[];
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  minutes: number;
  mode: "pomodoro" | "deep" | "custom";
  label?: string;
  completedAt: string;
}

export interface StudyGoal {
  id: string;
  title: string;
  target: number;
  current: number;
  unit: string;
  deadline?: string;
  updatedAt: string;
}

export interface StudyHabit {
  id: string;
  title: string;
  completedDates: string[]; // ISO YYYY-MM-DD
  updatedAt: string;
}

export interface EncryptedJournalEntry {
  id: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalStore {
  saltB64?: string;
  pinVerifier?: { ivB64: string; ciphertextB64: string };
  entries: EncryptedJournalEntry[];
}

export interface GirlLegacyModulesState {
  oilDisputes: {
    readSections: string[];
    completedSections: string[];
    lastSection?: string;
    bookmarks: string[];
    notesBySection: Record<string, string>;
    prefs?: Record<string, unknown>;
  };
  tradeLaw: {
    studyProgress: Record<string, unknown>;
    srs: Record<string, unknown>;
    quizHistory: unknown[];
    quizActive: Record<string, unknown> | null;
    quizLocks: Record<string, number>;
    spellingStats: Record<string, unknown>;
    vocabStats: Record<string, unknown>;
    practiceStats: Record<string, unknown>;
    nightlyReview: Record<string, unknown>;
    lastParagraphId?: string;
  };
}

export interface ActivityEvent {
  id: string;
  type: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface DailyActivitySummary {
  date: string;
  counts: Record<string, number>;
  studyMinutes: number;
  tasksCompleted: number;
}

export interface PanelSettings {
  mode: "light" | "night" | "auto";
  autoNightStartHour: number;
  autoNightEndHour: number;
  eyeProtectionIntensity: number;
  accentPreset: string;
  fontScale: number;
  lineHeight: number;
  cardRadius: "sm" | "md" | "lg";
  density: "comfortable" | "compact";
  reduceMotion: boolean;
  decorationsEnabled: boolean;
  enabledSections: SectionId[];
  hiddenWidgets: string[];
  defaultLandingSlug: string;
  pomodoroMinutes: number;
  breakMinutes: number;
  autoStartBreak: boolean;
  dailyStudyGoalMinutes: number;
  weeklyStudyGoalMinutes: number;
  flashcardDailyLimit: number;
  srsIntervalsHours: number[];
  soundEnabled: boolean;
  browserReminders: boolean;
  showWelcomeModal: boolean;
  welcomeModalDismissedDate?: string;
  welcomeModalSections: {
    sinceLastVisit: boolean;
    lastSession: boolean;
    mustDo: boolean;
    timeline: boolean;
  };
  journalAutoLockMinutes: number;
  lastBackupAt?: string;
}

export interface PanelState {
  schemaVersion: number;
  panel: PanelType;
  rev: number;
  updatedAt: string;
  lastLoginAt?: string;
  previousLoginAt?: string;
  lastVisitedRoute?: string;
  lastStudyContext?: {
    label: string;
    route: string;
    detail?: string;
    timestamp: string;
  };
  settings: PanelSettings;
  examCountdown: {
    title: string;
    targetIso: string;
    createdAtIso: string;
  };
  tasks: StudyTask[];
  calendarEvents: CalendarEvent[];
  courses: CourseItem[];
  notes: StudyNote[];
  flashcardDecks: FlashcardDeck[];
  quizzes: QuizDeck[];
  researchItems: ResearchItem[];
  codingProjects: CodingProject[];
  focusSessions: FocusSession[];
  goals: StudyGoal[];
  habits: StudyHabit[];
  journal: JournalStore;
  girlLegacyModules?: GirlLegacyModulesState;
  dailyActivitySummaries: DailyActivitySummary[];
  activityLog: ActivityEvent[];
}
