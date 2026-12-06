import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import type { PanelType } from "@/themes/types";
import type { PanelState } from "./types";

function stateKey(panel: PanelType): string {
  return `dy_local_state_v1_${panel}`;
}

function pendingKey(panel: PanelType): string {
  return `dy_pending_sync_v1_${panel}`;
}

export async function readLocalState(panel: PanelType): Promise<PanelState | null> {
  if (typeof window === "undefined") return null;
  let idbVal: PanelState | null = null;
  let lsVal: PanelState | null = null;
  try {
    const val = await idbGet<PanelState>(stateKey(panel));
    if (val) idbVal = val;
  } catch {
    // Fallback to localStorage below
  }
  try {
    const raw = window.localStorage.getItem(stateKey(panel));
    if (raw) lsVal = JSON.parse(raw) as PanelState;
  } catch {
    // ignore
  }
  if (idbVal && lsVal) {
    return (lsVal.updatedAt ?? "") > (idbVal.updatedAt ?? "") ? lsVal : idbVal;
  }
  return idbVal ?? lsVal;
}

export async function writeLocalState(panel: PanelType, state: PanelState): Promise<void> {
  if (typeof window === "undefined") return;
  // Synchronous crash/reload-safe mirror for quick page reloads before IDB commits
  try {
    const serialized = JSON.stringify(state);
    if (serialized.length < 1_500_000) {
      window.localStorage.setItem(stateKey(panel), serialized);
    }
  } catch {
    // localStorage quota exceeded; IndexedDB remains authoritative
  }
  try {
    await idbSet(stateKey(panel), state);
    return;
  } catch {
    if (!window.localStorage.getItem(stateKey(panel))) {
      throw new Error("فضای ذخیره‌سازی محلی مرورگر پر یا مسدود شده است.");
    }
  }
}

export async function readPendingFlag(panel: PanelType): Promise<number> {
  if (typeof window === "undefined") return 0;
  let lsPending = 0;
  try {
    const raw = window.localStorage.getItem(pendingKey(panel));
    if (raw) lsPending = Number(raw) || 0;
  } catch {
    // ignore
  }
  try {
    const val = await idbGet<number>(pendingKey(panel));
    if (typeof val === "number") return Math.max(val, lsPending);
  } catch {
    // ignore
  }
  return lsPending;
}

export async function writePendingFlag(panel: PanelType, count: number): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (count <= 0) {
      window.localStorage.removeItem(pendingKey(panel));
    } else {
      window.localStorage.setItem(pendingKey(panel), String(count));
    }
  } catch {
    // ignore
  }
  try {
    if (count <= 0) {
      await idbDel(pendingKey(panel));
    } else {
      await idbSet(pendingKey(panel), count);
    }
  } catch {
    // ignore
  }
}

export async function estimateStorageQuotaPercent(): Promise<number> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return 0;
  }
  try {
    const est = await navigator.storage.estimate();
    if (!est.quota || !est.usage) return 0;
    return Math.round((est.usage / est.quota) * 100);
  } catch {
    return 0;
  }
}
