import { describe, it, expect, beforeEach, vi } from "vitest";
import { createInitialPanelState } from "@/core/storage/defaults";
import {
  compactAndPruneActivityLog,
  importLegacyGirlLocalStorage,
  mergePanelStates,
  migratePanelState,
} from "@/core/storage/migrate";
import { usePanelStore } from "@/core/storage/store";

describe("Storage Migration, Compaction & Conflict Merge", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("rejects backups from a newer schemaVersion", () => {
    const base = createInitialPanelState("girl");
    expect(() => migratePanelState({ ...base, schemaVersion: 999 }, "girl")).toThrow();
  });

  it("prunes events older than 365 days and aggregates events older than 30 days", () => {
    const now = new Date("2026-12-06T12:00:00Z").getTime();
    const events = [
      {
        id: "recent",
        type: "task_complete",
        timestamp: "2026-12-05T10:00:00Z",
        payload: {},
      },
      {
        id: "old-60d",
        type: "timer_complete",
        timestamp: "2026-10-01T10:00:00Z",
        payload: { minutes: 25 },
      },
      {
        id: "expired-400d",
        type: "login",
        timestamp: "2025-10-01T10:00:00Z",
        payload: {},
      },
    ];

    const res = compactAndPruneActivityLog(events, [], now);
    expect(res.activityLog.map((e) => e.id)).toEqual(["recent"]);
    expect(res.dailyActivitySummaries).toHaveLength(1);
    expect(res.dailyActivitySummaries[0]?.date).toBe("2026-10-01");
    expect(res.dailyActivitySummaries[0]?.studyMinutes).toBe(25);
  });

  it("merges local and server states by item id using newer updatedAt", () => {
    const local = createInitialPanelState("boy");
    const server = createInitialPanelState("boy");
    local.rev = 2;
    server.rev = 3;

    local.tasks = [
      {
        id: "t-shared",
        title: "نسخه جدید محلی",
        priority: "high",
        status: "done",
        tags: [],
        starred: true,
        order: 0,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-06T10:00:00Z",
      },
      {
        id: "t-local-only",
        title: "فقط محلی",
        priority: "low",
        status: "todo",
        tags: [],
        starred: false,
        order: 1,
        createdAt: "2026-12-06T00:00:00Z",
        updatedAt: "2026-12-06T09:00:00Z",
      },
    ];

    server.tasks = [
      {
        id: "t-shared",
        title: "نسخه قدیمی سرور",
        priority: "low",
        status: "todo",
        tags: [],
        starred: false,
        order: 0,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-05T10:00:00Z",
      },
      {
        id: "t-server-only",
        title: "فقط سرور",
        priority: "medium",
        status: "todo",
        tags: [],
        starred: false,
        order: 2,
        createdAt: "2026-12-04T00:00:00Z",
        updatedAt: "2026-12-06T08:00:00Z",
      },
    ];

    const merged = mergePanelStates(local, server);
    expect(merged.rev).toBe(3);
    expect(merged.tasks.find((t) => t.id === "t-shared")?.title).toBe("نسخه جدید محلی");
    expect(merged.tasks.find((t) => t.id === "t-local-only")).toBeDefined();
    expect(merged.tasks.find((t) => t.id === "t-server-only")).toBeDefined();
  });

  it("imports legacy girl HTML localStorage keys once", () => {
    window.localStorage.setItem("itl_study_progress_v1", JSON.stringify({ p1: true }));
    window.localStorage.setItem("qg_quiz_history_v1", JSON.stringify([{ score: 18 }]));

    const initial = createInitialPanelState("girl");
    const first = importLegacyGirlLocalStorage(initial);
    expect(first.imported).toBe(true);
    expect(first.state.girlLegacyModules?.tradeLaw.studyProgress).toEqual({ p1: true });
    expect(first.state.girlLegacyModules?.tradeLaw.quizHistory).toEqual([{ score: 18 }]);

    const second = importLegacyGirlLocalStorage(first.state);
    expect(second.imported).toBe(false);
  });

  it("handles 409 sync conflict and validates backup JSON import", async () => {
    const local = createInitialPanelState("girl");
    const server = createInitialPanelState("girl");
    local.rev = 1;
    server.rev = 2;
    server.tasks = [
      ...server.tasks,
      {
        id: "server-task",
        title: "از سرور",
        priority: "medium",
        status: "todo",
        tags: [],
        starred: false,
        order: 9,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    usePanelStore.setState({
      panel: "girl",
      state: local,
      hydrated: true,
      storageMode: "redis",
      syncStatus: "synced",
      pendingChanges: 1,
      consecutiveFailures: 0,
      conflict: null,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({ conflict: true, serverState: server }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ rev: 3, syncedAt: new Date().toISOString() }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await usePanelStore.getState().syncNow();
    expect(usePanelStore.getState().conflict).not.toBeNull();

    await usePanelStore.getState().resolveConflict("merge");
    expect(usePanelStore.getState().conflict).toBeNull();
    expect(usePanelStore.getState().state?.tasks.some((t) => t.id === "server-task")).toBe(true);

    // Reject wrong-panel backup
    const wrongPanel = usePanelStore
      .getState()
      .importBackupJson(JSON.stringify(createInitialPanelState("boy")));
    expect(wrongPanel.ok).toBe(false);

    vi.unstubAllGlobals();
  });
});
