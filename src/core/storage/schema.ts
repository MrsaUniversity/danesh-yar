import { z } from "zod";
import { SCHEMA_VERSION } from "./types";

const sectionIds = [
  "dashboard",
  "calendar",
  "tasks",
  "courses",
  "notes",
  "flashcards",
  "exams",
  "special",
  "timer",
  "goals",
  "journal",
  "reports",
  "preview",
  "settings",
] as const;

export const panelStateSchema = z.object({
  schemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
  panel: z.enum(["girl", "boy"]),
  rev: z.number().int().min(0),
  updatedAt: z.string(),
  lastLoginAt: z.string().optional(),
  previousLoginAt: z.string().optional(),
  lastVisitedRoute: z.string().optional(),
  lastStudyContext: z
    .object({
      label: z.string(),
      route: z.string(),
      detail: z.string().optional(),
      timestamp: z.string(),
    })
    .optional(),
  settings: z.object({
    mode: z.enum(["light", "night", "auto"]),
    autoNightStartHour: z.number().int().min(0).max(23),
    autoNightEndHour: z.number().int().min(0).max(23),
    eyeProtectionIntensity: z.number().min(0).max(100),
    accentPreset: z.string(),
    fontScale: z.number().min(0.8).max(1.4),
    lineHeight: z.number().min(1.2).max(2.2),
    cardRadius: z.enum(["sm", "md", "lg"]),
    density: z.enum(["comfortable", "compact"]),
    reduceMotion: z.boolean(),
    decorationsEnabled: z.boolean(),
    enabledSections: z.array(z.enum(sectionIds)),
    hiddenWidgets: z.array(z.string()),
    defaultLandingSlug: z.string(),
    pomodoroMinutes: z.number().int().min(1).max(180),
    breakMinutes: z.number().int().min(1).max(60),
    autoStartBreak: z.boolean(),
    dailyStudyGoalMinutes: z.number().int().min(10).max(1440),
    weeklyStudyGoalMinutes: z.number().int().min(10).max(10080),
    flashcardDailyLimit: z.number().int().min(1).max(500),
    srsIntervalsHours: z.array(z.number().positive()).min(1),
    soundEnabled: z.boolean(),
    browserReminders: z.boolean(),
    showWelcomeModal: z.boolean(),
    welcomeModalDismissedDate: z.string().optional(),
    welcomeModalSections: z.object({
      sinceLastVisit: z.boolean(),
      lastSession: z.boolean(),
      mustDo: z.boolean(),
      timeline: z.boolean(),
    }),
    journalAutoLockMinutes: z.number().int().min(1).max(120),
    lastBackupAt: z.string().optional(),
  }),
  examCountdown: z.object({
    title: z.string().min(1),
    targetIso: z.string(),
    createdAtIso: z.string(),
  }),
  tasks: z.array(z.any()),
  calendarEvents: z.array(z.any()),
  courses: z.array(z.any()),
  notes: z.array(z.any()),
  flashcardDecks: z.array(z.any()),
  quizzes: z.array(z.any()),
  researchItems: z.array(z.any()),
  codingProjects: z.array(z.any()),
  focusSessions: z.array(z.any()),
  goals: z.array(z.any()),
  habits: z.array(z.any()),
  journal: z.object({
    saltB64: z.string().optional(),
    pinVerifier: z
      .object({
        ivB64: z.string(),
        ciphertextB64: z.string(),
      })
      .optional(),
    entries: z.array(
      z.object({
        id: z.string(),
        ivB64: z.string(),
        ciphertextB64: z.string(),
        createdAt: z.string(),
        updatedAt: z.string(),
      })
    ),
  }),
  girlLegacyModules: z.any().optional(),
  dailyActivitySummaries: z.array(z.any()),
  activityLog: z.array(z.any()),
});
