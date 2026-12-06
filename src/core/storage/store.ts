"use client";

import { create } from "zustand";
import type { PanelType } from "@/themes/types";
import { createInitialPanelState } from "./defaults";
import {
  estimateStorageQuotaPercent,
  readLocalState,
  readPendingFlag,
  writeLocalState,
  writePendingFlag,
} from "./indexedDb";
import {
  compactAndPruneActivityLog,
  importLegacyGirlLocalStorage,
  mergePanelStates,
  migratePanelState,
} from "./migrate";
import { panelStateSchema } from "./schema";
import type { ActivityEvent, PanelState } from "./types";

export type SyncStatus = "synced" | "syncing" | "offline" | "error" | "local-only";

export interface SyncConflict {
  localState: PanelState;
  serverState: PanelState;
}

interface PanelStoreState {
  panel: PanelType | null;
  state: PanelState | null;
  hydrated: boolean;
  syncStatus: SyncStatus;
  pendingChanges: number;
  consecutiveFailures: number;
  lastSyncedAt: string | null;
  storageMode: "redis" | "local-only";
  estimatedBytes: number;
  quotaPercent: number;
  conflict: SyncConflict | null;
  passwordIsDefault: boolean;
  sessionExpiresAt: number | null;
  sessionRemember: boolean;

  initialize: (panel: PanelType) => Promise<void>;
  updateState: (updater: (prev: PanelState) => PanelState, skipSync?: boolean) => void;
  logEvent: (type: string, payload?: Record<string, unknown>) => void;
  syncNow: () => Promise<void>;
  resolveConflict: (strategy: "mine" | "server" | "merge") => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  setSessionMeta: (meta: {
    passwordIsDefault?: boolean;
    sessionExpiresAt?: number | null;
    sessionRemember?: boolean;
    storageMode?: "redis" | "local-only";
  }) => void;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight = false;

function computeEstimatedBytes(state: PanelState): number {
  try {
    return new Blob([JSON.stringify(state)]).size;
  } catch {
    return JSON.stringify(state).length;
  }
}

export const usePanelStore = create<PanelStoreState>((set, get) => ({
  panel: null,
  state: null,
  hydrated: false,
  syncStatus: "synced",
  pendingChanges: 0,
  consecutiveFailures: 0,
  lastSyncedAt: null,
  storageMode: "local-only",
  estimatedBytes: 0,
  quotaPercent: 0,
  conflict: null,
  passwordIsDefault: false,
  sessionExpiresAt: null,
  sessionRemember: false,

  setSessionMeta: (meta) => set(meta),

  initialize: async (panel: PanelType) => {
    const existing = get();
    if (existing.hydrated && existing.panel === panel && existing.state) {
      return;
    }

    const localRaw = await readLocalState(panel);
    let localState = localRaw ? migratePanelState(localRaw, panel) : createInitialPanelState(panel);
    let pending = await readPendingFlag(panel);

    const legacyImport = importLegacyGirlLocalStorage(localState);
    if (legacyImport.imported) {
      localState = legacyImport.state;
      pending = Math.max(1, pending + 1);
      await writeLocalState(panel, localState);
      await writePendingFlag(panel, pending);
    }

    // Record login transition if coming right from login
    if (
      typeof window !== "undefined" &&
      window.sessionStorage.getItem("dy_just_logged_in") === "1"
    ) {
      window.sessionStorage.removeItem("dy_just_logged_in");
      const nowIso = new Date().toISOString();
      const loginEvent: ActivityEvent = {
        id: crypto.randomUUID(),
        type: "login",
        timestamp: nowIso,
        payload: { panel },
      };
      localState = {
        ...localState,
        previousLoginAt: localState.lastLoginAt || localState.updatedAt,
        lastLoginAt: nowIso,
        updatedAt: nowIso,
        activityLog: [loginEvent, ...localState.activityLog].slice(0, 500),
      };
      pending = Math.max(1, pending + 1);
      await writeLocalState(panel, localState);
      await writePendingFlag(panel, pending);
    }

    const quotaPercent = await estimateStorageQuotaPercent();
    set({
      panel,
      state: localState,
      hydrated: true,
      pendingChanges: pending,
      estimatedBytes: computeEstimatedBytes(localState),
      quotaPercent,
      syncStatus: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "syncing",
    });

    // Fetch server state & session meta
    try {
      const [sessionRes, stateRes] = await Promise.all([
        fetch("/api/auth/session", { credentials: "include" }),
        fetch("/api/state", { credentials: "include" }),
      ]);

      if (sessionRes.ok) {
        const sessionData = (await sessionRes.json()) as {
          passwordIsDefault?: boolean;
          expiresAt?: number;
          remember?: boolean;
          storageMode?: "redis" | "local-only";
        };
        set({
          passwordIsDefault: Boolean(sessionData.passwordIsDefault),
          sessionExpiresAt: sessionData.expiresAt ?? null,
          sessionRemember: Boolean(sessionData.remember),
          storageMode: sessionData.storageMode ?? "local-only",
        });
      }

      if (stateRes.ok) {
        const data = (await stateRes.json()) as {
          storageMode: "redis" | "local-only";
          state: PanelState | null;
        };
        set({ storageMode: data.storageMode });

        if (data.storageMode === "local-only") {
          set({ syncStatus: "local-only" });
          return;
        }

        if (data.state) {
          const serverState = migratePanelState(data.state, panel);
          if (pending > 0 && localRaw) {
            if (serverState.rev > localState.rev) {
              set({ conflict: { localState, serverState }, syncStatus: "error" });
              return;
            }
            // Local has pending changes ahead of server -> push
            await get().syncNow();
            return;
          }

          // Adopt server state if strictly newer than local
          const serverNewer =
            serverState.rev > localState.rev ||
            (serverState.rev === localState.rev &&
              (serverState.updatedAt ?? "") > (localState.updatedAt ?? ""));
          if (!localRaw || serverNewer) {
            await writeLocalState(panel, serverState);
            await writePendingFlag(panel, 0);
            set({
              state: serverState,
              pendingChanges: 0,
              syncStatus: "synced",
              lastSyncedAt: new Date().toISOString(),
              estimatedBytes: computeEstimatedBytes(serverState),
            });
            return;
          }
        } else if (localRaw || pending > 0) {
          // Server empty -> push local state
          await get().syncNow();
          return;
        }
        set({ syncStatus: "synced", lastSyncedAt: new Date().toISOString() });
      } else {
        set({ syncStatus: "error" });
      }
    } catch {
      set({
        syncStatus: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
      });
    }
  },

  updateState: (updater, skipSync = false) => {
    const current = get();
    if (!current.state || !current.panel) return;

    const nowIso = new Date().toISOString();
    const updated = updater(current.state);
    const compacted = compactAndPruneActivityLog(
      updated.activityLog,
      updated.dailyActivitySummaries
    );
    const nextState: PanelState = {
      ...updated,
      updatedAt: nowIso,
      activityLog: compacted.activityLog,
      dailyActivitySummaries: compacted.dailyActivitySummaries,
    };

    const nextPending = skipSync ? current.pendingChanges : current.pendingChanges + 1;
    set({
      state: nextState,
      pendingChanges: nextPending,
      estimatedBytes: computeEstimatedBytes(nextState),
    });

    void writeLocalState(current.panel, nextState);
    void writePendingFlag(current.panel, nextPending);

    if (skipSync || current.storageMode === "local-only") {
      if (current.storageMode === "local-only") {
        set({ syncStatus: "local-only" });
      }
      return;
    }

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void get().syncNow();
    }, 2000);
  },

  logEvent: (type, payload = {}) => {
    get().updateState((prev) => {
      const ev: ActivityEvent = {
        id: crypto.randomUUID(),
        type,
        timestamp: new Date().toISOString(),
        payload,
      };
      return {
        ...prev,
        activityLog: [ev, ...prev.activityLog],
      };
    });
  },

  syncNow: async () => {
    const current = get();
    if (!current.state || !current.panel || syncInFlight) return;
    if (current.storageMode === "local-only") {
      set({ syncStatus: "local-only" });
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      set({ syncStatus: "offline" });
      return;
    }

    syncInFlight = true;
    set({ syncStatus: "syncing" });

    try {
      const res = await fetch("/api/state", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseRev: current.state.rev,
          state: current.state,
        }),
      });

      if (res.status === 409) {
        const conflictData = (await res.json()) as { serverState?: PanelState };
        if (conflictData.serverState) {
          set({
            conflict: {
              localState: current.state,
              serverState: migratePanelState(conflictData.serverState, current.panel),
            },
            syncStatus: "error",
          });
        }
        return;
      }

      if (res.status === 503) {
        set({ storageMode: "local-only", syncStatus: "local-only" });
        return;
      }

      if (!res.ok) {
        throw new Error(`Sync failed with HTTP ${res.status}`);
      }

      const data = (await res.json()) as { rev: number; syncedAt: string };
      const latest = get().state;
      if (latest && get().panel) {
        const syncedState: PanelState = { ...latest, rev: data.rev };
        await writeLocalState(get().panel!, syncedState);
        await writePendingFlag(get().panel!, 0);
        set({
          state: syncedState,
          pendingChanges: 0,
          consecutiveFailures: 0,
          syncStatus: "synced",
          lastSyncedAt: data.syncedAt,
        });
      }
    } catch {
      const failures = get().consecutiveFailures + 1;
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      set({
        consecutiveFailures: failures,
        syncStatus: offline ? "offline" : "error",
      });

      if (!offline && failures <= 5) {
        const backoffMs = Math.min(30_000, 2000 * Math.pow(2, failures - 1));
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(() => {
          void get().syncNow();
        }, backoffMs);
      }
    } finally {
      syncInFlight = false;
    }
  },

  resolveConflict: async (strategy) => {
    const current = get();
    if (!current.conflict || !current.panel) return;

    const { localState, serverState } = current.conflict;
    let resolved: PanelState;
    if (strategy === "server") {
      resolved = serverState;
    } else if (strategy === "mine") {
      resolved = { ...localState, rev: serverState.rev, updatedAt: new Date().toISOString() };
    } else {
      resolved = mergePanelStates(localState, serverState);
    }

    await writeLocalState(current.panel, resolved);
    await writePendingFlag(current.panel, strategy === "server" ? 0 : 1);
    set({
      state: resolved,
      conflict: null,
      pendingChanges: strategy === "server" ? 0 : 1,
      estimatedBytes: computeEstimatedBytes(resolved),
    });

    if (strategy !== "server") {
      await get().syncNow();
    } else {
      set({ syncStatus: "synced", lastSyncedAt: new Date().toISOString() });
    }
  },

  exportBackupJson: () => {
    const state = get().state;
    if (!state) return "{}";
    const nowIso = new Date().toISOString();
    const withBackupTimestamp: PanelState = {
      ...state,
      settings: {
        ...state.settings,
        lastBackupAt: nowIso,
      },
    };
    get().updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: nowIso },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "backup_export",
          timestamp: nowIso,
          payload: {},
        },
        ...prev.activityLog,
      ],
    }));
    return JSON.stringify(withBackupTimestamp, null, 2);
  },

  importBackupJson: (jsonText) => {
    const current = get();
    if (!current.panel) {
      return { ok: false, error: "پنل فعال یافت نشد." };
    }

    let raw: unknown;
    try {
      raw = JSON.parse(jsonText);
    } catch {
      return { ok: false, error: "فایل انتخاب‌شده JSON معتبر نیست." };
    }

    if (!raw || typeof raw !== "object") {
      return { ok: false, error: "ساختار فایل پشتیبان نامعتبر است." };
    }

    const obj = raw as Record<string, unknown>;
    if (obj.panel && obj.panel !== current.panel) {
      return {
        ok: false,
        error: `این فایل متعلق به پنل «${String(obj.panel)}» است و با پنل فعلی مطابقت ندارد.`,
      };
    }

    try {
      const migrated = migratePanelState(raw, current.panel);
      const checked = panelStateSchema.safeParse(migrated);
      if (!checked.success) {
        const detail = checked.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
          .join(" | ");
        return { ok: false, error: `خطا در اعتبارسنجی فایل پشتیبان: ${detail}` };
      }

      const restored: PanelState = {
        ...(checked.data as PanelState),
        rev: current.state?.rev ?? 0,
        updatedAt: new Date().toISOString(),
      };
      get().updateState(() => ({
        ...restored,
        activityLog: [
          {
            id: crypto.randomUUID(),
            type: "backup_restore",
            timestamp: new Date().toISOString(),
            payload: {},
          },
          ...restored.activityLog,
        ],
      }));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "بازیابی فایل پشتیبان ناموفق بود.",
      };
    }
  },
}));
