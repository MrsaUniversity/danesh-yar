import { getRedisClient } from "@/core/storage/redis";
import { toPersianDigits } from "@/core/utils/digits";

export interface LockoutRecord {
  failures: number;
  lockCount: number;
  lockedUntil: number | null;
  updatedAt: number;
}

const MAX_ATTEMPTS = 5;
const BASE_LOCK_MINUTES = 15;
const MAX_LOCK_MINUTES = 24 * 60; // 24h
const RECORD_TTL_SECONDS = 24 * 60 * 60;

const memoryLockouts = new Map<string, LockoutRecord>();
const memoryExportHits = new Map<string, { count: number; resetAt: number }>();

function makeLoginKey(ip: string, username: string): string {
  const normUser = username.trim().toLowerCase() || "unknown";
  const normIp = ip.trim() || "0.0.0.0";
  return `dy:auth:lock:${normIp}:${normUser}`;
}

export function computeLockDurationMinutes(lockCount: number): number {
  const exp = Math.max(0, lockCount - 1);
  return Math.min(MAX_LOCK_MINUTES, BASE_LOCK_MINUTES * Math.pow(2, exp));
}

export function formatLockoutMessage(remainingMinutes: number): string {
  const mins = Math.max(1, Math.ceil(remainingMinutes));
  return `تعداد تلاش‌ها زیاد بود؛ ${toPersianDigits(mins)} دقیقه دیگر دوباره امتحان کن`;
}

export async function checkLoginLockout(
  ip: string,
  username: string,
  nowMs: number = Date.now()
): Promise<{
  locked: boolean;
  remainingMinutes: number;
  message?: string;
  inMemoryFallback: boolean;
}> {
  const key = makeLoginKey(ip, username);
  const { redis } = getRedisClient();

  let rec: LockoutRecord | null = null;
  if (redis) {
    rec = await redis.get<LockoutRecord>(key);
  } else {
    rec = memoryLockouts.get(key) ?? null;
  }

  if (rec?.lockedUntil && rec.lockedUntil > nowMs) {
    const remainingMinutes = Math.ceil((rec.lockedUntil - nowMs) / 60_000);
    return {
      locked: true,
      remainingMinutes,
      message: formatLockoutMessage(remainingMinutes),
      inMemoryFallback: !redis,
    };
  }

  return {
    locked: false,
    remainingMinutes: 0,
    inMemoryFallback: !redis,
  };
}

export async function recordLoginFailure(
  ip: string,
  username: string,
  nowMs: number = Date.now()
): Promise<{
  locked: boolean;
  remainingMinutes: number;
  message?: string;
  failures: number;
  inMemoryFallback: boolean;
}> {
  const key = makeLoginKey(ip, username);
  const { redis } = getRedisClient();

  let rec: LockoutRecord = (redis
    ? await redis.get<LockoutRecord>(key)
    : memoryLockouts.get(key)) ?? {
    failures: 0,
    lockCount: 0,
    lockedUntil: null,
    updatedAt: nowMs,
  };

  if (rec.lockedUntil && rec.lockedUntil <= nowMs) {
    // Previous lock expired; reset consecutive failures while keeping lockCount for doubling on repeat
    rec = {
      failures: 0,
      lockCount: rec.lockCount,
      lockedUntil: null,
      updatedAt: nowMs,
    };
  }

  rec.failures += 1;
  rec.updatedAt = nowMs;

  if (rec.failures >= MAX_ATTEMPTS) {
    rec.lockCount += 1;
    const durationMin = computeLockDurationMinutes(rec.lockCount);
    rec.lockedUntil = nowMs + durationMin * 60_000;
    rec.failures = 0;
  }

  if (redis) {
    await redis.set(key, rec, { ex: RECORD_TTL_SECONDS });
  } else {
    memoryLockouts.set(key, rec);
  }

  if (rec.lockedUntil && rec.lockedUntil > nowMs) {
    const remainingMinutes = Math.ceil((rec.lockedUntil - nowMs) / 60_000);
    return {
      locked: true,
      remainingMinutes,
      message: formatLockoutMessage(remainingMinutes),
      failures: rec.failures,
      inMemoryFallback: !redis,
    };
  }

  return {
    locked: false,
    remainingMinutes: 0,
    failures: rec.failures,
    inMemoryFallback: !redis,
  };
}

export async function clearLoginLockout(ip: string, username: string): Promise<void> {
  const key = makeLoginKey(ip, username);
  const { redis } = getRedisClient();
  if (redis) {
    await redis.del(key);
  } else {
    memoryLockouts.delete(key);
  }
}

export async function checkExportRateLimit(
  ip: string,
  panel: string,
  limit = 30,
  windowMs = 60_000
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const key = `dy:export:rl:${panel}:${ip}`;
  const { redis } = getRedisClient();
  const now = Date.now();

  if (redis) {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, Math.ceil(windowMs / 1000));
    }
    if (count > limit) {
      return { allowed: false, retryAfterSec: Math.ceil(windowMs / 1000) };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  const current = memoryExportHits.get(key);
  if (!current || current.resetAt <= now) {
    memoryExportHits.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  current.count += 1;
  if (current.count > limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function __resetRateLimitMemoryForTests() {
  memoryLockouts.clear();
  memoryExportHits.clear();
}
