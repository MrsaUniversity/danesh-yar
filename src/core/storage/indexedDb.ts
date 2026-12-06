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
  try {
    const val = await idbGet<PanelState>(stateKey(panel));
    if (val) return val;
  } catch {
    // Fallback to localStorage below
  }
  try {
    const raw = window.localStorage.getItem(stateKey(panel));
    return raw ? (JSON.parse(raw) as PanelState) : null;
  } catch {
    return null;
  }
}

export async function writeLocalState(panel: PanelType, state: PanelState): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await idbSet(stateKey(panel), state);
    return;
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
  }
  try {
    window.localStorage.setItem(stateKey(panel), JSON.stringify(state));
  } catch {
    throw new Error("فضای ذخیره‌سازی محلی مرورگر پر یا مسدود شده است.");
  }
}

export async function readPendingFlag(panel: PanelType): Promise<number> {
  if (typeof window === "undefined") return 0;
  try {
    const val = await idbGet<number>(pendingKey(panel));
    if (typeof val === "number") return val;
  } catch {
    // ignore
  }
  try {
    const raw = window.localStorage.getItem(pendingKey(panel));
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

export async function writePendingFlag(panel: PanelType, count: number): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (count <= 0) {
      await idbDel(pendingKey(panel));
    } else {
      await idbSet(pendingKey(panel), count);
    }
    return;
  } catch {
    // fallback
  }
  try {
    if (count <= 0) {
      window.localStorage.removeItem(pendingKey(panel));
    } else {
      window.localStorage.setItem(pendingKey(panel), String(count));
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
