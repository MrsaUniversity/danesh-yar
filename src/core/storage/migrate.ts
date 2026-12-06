import type { PanelType } from "@/themes/types";
import { createInitialPanelState } from "./defaults";
import { panelStateSchema } from "./schema";
import {
  SCHEMA_VERSION,
  type ActivityEvent,
  type DailyActivitySummary,
  type PanelState,
} from "./types";

const LOG_RETENTION_DAYS = 365;
const RECENT_DETAIL_DAYS = 30;
const MAX_DETAILED_EVENTS = 500;

export function compactAndPruneActivityLog(
  events: ActivityEvent[],
  existingSummaries: DailyActivitySummary[],
  nowMs: number = Date.now()
): { activityLog: ActivityEvent[]; dailyActivitySummaries: DailyActivitySummary[] } {
  const retentionCutoff = nowMs - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const detailCutoff = nowMs - RECENT_DETAIL_DAYS * 24 * 60 * 60 * 1000;

  const summaryMap = new Map<string, DailyActivitySummary>();
  for (const sum of existingSummaries) {
    const sumMs = new Date(`${sum.date}T00:00:00Z`).getTime();
    if (!Number.isNaN(sumMs) && sumMs >= retentionCutoff) {
      summaryMap.set(sum.date, { ...sum, counts: { ...sum.counts } });
    }
  }

  const keptDetailed: ActivityEvent[] = [];
  for (const ev of events) {
    const ts = new Date(ev.timestamp).getTime();
    if (Number.isNaN(ts) || ts < retentionCutoff) {
      continue; // auto-prune > 365 days
    }
    if (ts >= detailCutoff && keptDetailed.length < MAX_DETAILED_EVENTS) {
      keptDetailed.push(ev);
    } else {
      const dateKey = ev.timestamp.slice(0, 10);
      const cur = summaryMap.get(dateKey) ?? {
        date: dateKey,
        counts: {},
        studyMinutes: 0,
        tasksCompleted: 0,
      };
      cur.counts[ev.type] = (cur.counts[ev.type] ?? 0) + 1;
      if (ev.type === "timer_complete" && typeof ev.payload?.minutes === "number") {
        cur.studyMinutes += ev.payload.minutes;
      }
      if (ev.type === "task_complete") {
        cur.tasksCompleted += 1;
      }
      summaryMap.set(dateKey, cur);
    }
  }

  const dailyActivitySummaries = Array.from(summaryMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  return { activityLog: keptDetailed, dailyActivitySummaries };
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * One-time import from legacy localStorage keys used by the standalone girl HTML apps.
 */
export function importLegacyGirlLocalStorage(state: PanelState): {
  state: PanelState;
  imported: boolean;
} {
  if (state.panel !== "girl" || typeof window === "undefined") {
    return { state, imported: false };
  }
  const FLAG_KEY = "dy_girl_legacy_imported_v1";
  if (window.localStorage.getItem(FLAG_KEY) === "1") {
    return { state, imported: false };
  }

  const studyProgress = safeParseJson<Record<string, unknown>>(
    window.localStorage.getItem("itl_study_progress_v1")
  );
  const srs = safeParseJson<Record<string, unknown>>(window.localStorage.getItem("itl_srs_v1"));
  const quizHistory = safeParseJson<unknown[]>(window.localStorage.getItem("qg_quiz_history_v1"));
  const spellingStats = safeParseJson<Record<string, unknown>>(
    window.localStorage.getItem("sp_spelling_stats_v1")
  );
  const vocabStats = safeParseJson<Record<string, unknown>>(
    window.localStorage.getItem("vg_vocab_stats_v1")
  );
  const practiceStats = safeParseJson<Record<string, unknown>>(
    window.localStorage.getItem("pp_practice_stats_v1")
  );
  const nightlyReview = safeParseJson<Record<string, unknown>>(
    window.localStorage.getItem("nr_nightly_review_v1")
  );

  const hasAny = Boolean(
    studyProgress ||
    srs ||
    quizHistory ||
    spellingStats ||
    vocabStats ||
    practiceStats ||
    nightlyReview
  );

  window.localStorage.setItem(FLAG_KEY, "1");
  if (!hasAny) {
    return { state, imported: false };
  }

  const currentLegacy =
    state.girlLegacyModules ?? createInitialPanelState("girl").girlLegacyModules!;
  const nextState: PanelState = {
    ...state,
    girlLegacyModules: {
      ...currentLegacy,
      tradeLaw: {
        ...currentLegacy.tradeLaw,
        ...(studyProgress ? { studyProgress } : {}),
        ...(srs ? { srs } : {}),
        ...(Array.isArray(quizHistory) ? { quizHistory } : {}),
        ...(spellingStats ? { spellingStats } : {}),
        ...(vocabStats ? { vocabStats } : {}),
        ...(practiceStats ? { practiceStats } : {}),
        ...(nightlyReview ? { nightlyReview } : {}),
      },
    },
  };

  return { state: nextState, imported: true };
}

export function migratePanelState(raw: unknown, panel: PanelType): PanelState {
  const base = createInitialPanelState(panel);
  if (!raw || typeof raw !== "object") {
    return base;
  }

  const candidate = raw as Record<string, unknown>;
  const ver = typeof candidate.schemaVersion === "number" ? candidate.schemaVersion : 0;
  if (ver > SCHEMA_VERSION) {
    throw new Error(
      `نسخه فایل (${ver}) از نسخه فعلی برنامه (${SCHEMA_VERSION}) جدیدتر است و قابل بازیابی نیست.`
    );
  }

  const merged: PanelState = {
    ...base,
    ...(candidate as Partial<PanelState>),
    panel,
    schemaVersion: SCHEMA_VERSION,
    settings: {
      ...base.settings,
      ...((candidate.settings as Partial<PanelState["settings"]>) ?? {}),
      welcomeModalSections: {
        ...base.settings.welcomeModalSections,
        ...((candidate.settings as Partial<PanelState["settings"]>)?.welcomeModalSections ?? {}),
      },
    },
    examCountdown: {
      ...base.examCountdown,
      ...((candidate.examCountdown as Partial<PanelState["examCountdown"]>) ?? {}),
    },
    journal: {
      ...base.journal,
      ...((candidate.journal as Partial<PanelState["journal"]>) ?? {}),
    },
  };

  if (panel === "girl") {
    merged.girlLegacyModules = {
      oilDisputes: {
        ...base.girlLegacyModules!.oilDisputes,
        ...(merged.girlLegacyModules?.oilDisputes ?? {}),
      },
      tradeLaw: {
        ...base.girlLegacyModules!.tradeLaw,
        ...(merged.girlLegacyModules?.tradeLaw ?? {}),
      },
    };
  }

  const compacted = compactAndPruneActivityLog(
    merged.activityLog ?? [],
    merged.dailyActivitySummaries ?? []
  );
  merged.activityLog = compacted.activityLog;
  merged.dailyActivitySummaries = compacted.dailyActivitySummaries;

  const validated = panelStateSchema.safeParse(merged);
  if (!validated.success) {
    throw new Error("ساختار داده‌های ذخیره‌شده معتبر نیست.");
  }

  return validated.data as PanelState;
}

export function mergeByIdWithUpdatedAt<T extends { id: string; updatedAt?: string }>(
  localItems: T[],
  serverItems: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of serverItems) {
    map.set(item.id, item);
  }
  for (const item of localItems) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      continue;
    }
    const localTs = item.updatedAt ? new Date(item.updatedAt).getTime() : 0;
    const serverTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
    if (localTs >= serverTs) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergePanelStates(localState: PanelState, serverState: PanelState): PanelState {
  const useLocalMeta =
    new Date(localState.updatedAt).getTime() >= new Date(serverState.updatedAt).getTime();

  return {
    ...(useLocalMeta ? localState : serverState),
    rev: Math.max(localState.rev, serverState.rev),
    updatedAt: new Date().toISOString(),
    tasks: mergeByIdWithUpdatedAt(localState.tasks, serverState.tasks),
    calendarEvents: mergeByIdWithUpdatedAt(localState.calendarEvents, serverState.calendarEvents),
    courses: mergeByIdWithUpdatedAt(localState.courses, serverState.courses),
    notes: mergeByIdWithUpdatedAt(localState.notes, serverState.notes),
    flashcardDecks: mergeByIdWithUpdatedAt(localState.flashcardDecks, serverState.flashcardDecks),
    quizzes: mergeByIdWithUpdatedAt(localState.quizzes, serverState.quizzes),
    researchItems: mergeByIdWithUpdatedAt(localState.researchItems, serverState.researchItems),
    codingProjects: mergeByIdWithUpdatedAt(localState.codingProjects, serverState.codingProjects),
    goals: mergeByIdWithUpdatedAt(localState.goals, serverState.goals),
    habits: mergeByIdWithUpdatedAt(localState.habits, serverState.habits),
    focusSessions: Array.from(
      new Map(
        [...serverState.focusSessions, ...localState.focusSessions].map((s) => [s.id, s])
      ).values()
    ),
    journal: {
      saltB64: localState.journal.saltB64 || serverState.journal.saltB64,
      pinVerifier: localState.journal.pinVerifier || serverState.journal.pinVerifier,
      entries: mergeByIdWithUpdatedAt(localState.journal.entries, serverState.journal.entries),
    },
    activityLog: Array.from(
      new Map(
        [...localState.activityLog, ...serverState.activityLog].map((e) => [e.id, e])
      ).values()
    ).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  };
}
