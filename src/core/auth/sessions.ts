import { getRedisClient } from "@/core/storage/redis";
import type { PanelType } from "@/themes/types";

export interface ActiveSessionRecord {
  jti: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
  remember: boolean;
}

const memorySessions = new Map<PanelType, Map<string, ActiveSessionRecord>>();
const memoryDenylist = new Map<string, number>();
const memoryRevokeBefore = new Map<PanelType, number>();

function getMemoryPanelMap(panel: PanelType) {
  let map = memorySessions.get(panel);
  if (!map) {
    map = new Map();
    memorySessions.set(panel, map);
  }
  return map;
}

export function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "مرورگر ناشناس";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "OS";
  return `${browser} / ${os}`;
}

export async function registerActiveSession(
  panel: PanelType,
  record: ActiveSessionRecord
): Promise<void> {
  const { redis } = getRedisClient();
  if (redis) {
    const key = `dy:auth:sessions:${panel}`;
    const existing = (await redis.get<Record<string, ActiveSessionRecord>>(key)) || {};
    const now = Date.now();
    for (const [k, v] of Object.entries(existing)) {
      if (v.expiresAt <= now) delete existing[k];
    }
    existing[record.jti] = record;
    await redis.set(key, existing, { ex: 366 * 24 * 60 * 60 });
    return;
  }
  const map = getMemoryPanelMap(panel);
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) map.delete(k);
  }
  map.set(record.jti, record);
}

export async function listActiveSessions(panel: PanelType): Promise<ActiveSessionRecord[]> {
  const now = Date.now();
  const { redis } = getRedisClient();
  if (redis) {
    const key = `dy:auth:sessions:${panel}`;
    const existing = (await redis.get<Record<string, ActiveSessionRecord>>(key)) || {};
    const revokeBefore = (await redis.get<number>(`dy:auth:revoke_before:${panel}`)) || 0;
    return Object.values(existing)
      .filter((s) => s.expiresAt > now && new Date(s.createdAt).getTime() >= revokeBefore)
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  }
  const map = getMemoryPanelMap(panel);
  const revokeBefore = memoryRevokeBefore.get(panel) || 0;
  return Array.from(map.values())
    .filter((s) => s.expiresAt > now && new Date(s.createdAt).getTime() >= revokeBefore)
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
}

export async function touchActiveSession(
  panel: PanelType,
  jti: string,
  expiresAt?: number
): Promise<void> {
  const { redis } = getRedisClient();
  const nowIso = new Date().toISOString();
  if (redis) {
    const key = `dy:auth:sessions:${panel}`;
    const existing = (await redis.get<Record<string, ActiveSessionRecord>>(key)) || {};
    if (existing[jti]) {
      existing[jti].lastSeenAt = nowIso;
      if (expiresAt) existing[jti].expiresAt = expiresAt;
      await redis.set(key, existing, { ex: 366 * 24 * 60 * 60 });
    }
    return;
  }
  const rec = getMemoryPanelMap(panel).get(jti);
  if (rec) {
    rec.lastSeenAt = nowIso;
    if (expiresAt) rec.expiresAt = expiresAt;
  }
}

export async function revokeSession(
  panel: PanelType,
  jti: string,
  expSeconds: number
): Promise<void> {
  const ttl = Math.max(60, expSeconds - Math.floor(Date.now() / 1000));
  const { redis } = getRedisClient();
  if (redis) {
    await redis.set(`dy:auth:deny:${jti}`, "1", { ex: ttl });
    const key = `dy:auth:sessions:${panel}`;
    const existing = (await redis.get<Record<string, ActiveSessionRecord>>(key)) || {};
    delete existing[jti];
    await redis.set(key, existing, { ex: 366 * 24 * 60 * 60 });
    return;
  }
  memoryDenylist.set(jti, Date.now() + ttl * 1000);
  getMemoryPanelMap(panel).delete(jti);
}

export async function revokeAllPanelSessions(panel: PanelType): Promise<void> {
  const nowMs = Date.now();
  const { redis } = getRedisClient();
  if (redis) {
    await redis.set(`dy:auth:revoke_before:${panel}`, nowMs, { ex: 366 * 24 * 60 * 60 });
    await redis.del(`dy:auth:sessions:${panel}`);
    return;
  }
  memoryRevokeBefore.set(panel, nowMs);
  getMemoryPanelMap(panel).clear();
}

export async function isSessionRevoked(
  panel: PanelType,
  jti: string,
  iatSeconds: number
): Promise<boolean> {
  const { redis } = getRedisClient();
  if (redis) {
    const [denied, revokeBefore] = await Promise.all([
      redis.get<string>(`dy:auth:deny:${jti}`),
      redis.get<number>(`dy:auth:revoke_before:${panel}`),
    ]);
    if (denied) return true;
    if (revokeBefore && iatSeconds * 1000 < revokeBefore) return true;
    return false;
  }
  const denyUntil = memoryDenylist.get(jti);
  if (denyUntil && denyUntil > Date.now()) return true;
  const revokeBefore = memoryRevokeBefore.get(panel);
  if (revokeBefore && iatSeconds * 1000 < revokeBefore) return true;
  return false;
}
