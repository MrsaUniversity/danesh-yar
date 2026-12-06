import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/core/auth/csrf";
import { getAuthenticatedSession } from "@/core/auth/requestSession";
import { getRedisClient } from "@/core/storage/redis";
import { panelStateSchema } from "@/core/storage/schema";
import type { ActivityEvent, PanelState } from "@/core/storage/types";
import type { PanelType } from "@/themes/types";

const TTL_400_DAYS_SEC = 400 * 24 * 60 * 60;
const CHUNK_THRESHOLD_BYTES = 900 * 1024;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const CHUNKABLE_SECTIONS = [
  "notes",
  "flashcardDecks",
  "activityLog",
  "girlLegacyModules",
  "journal",
] as const;

interface StoredDocumentWrapper {
  __chunked?: boolean;
  chunks?: string[];
  state: PanelState;
}

function mainKey(panel: PanelType): string {
  return `dy:${panel}:state:v1`;
}

function sectionKey(panel: PanelType, sec: string): string {
  return `dy:${panel}:sec:${sec}`;
}

async function readServerState(panel: PanelType): Promise<PanelState | null> {
  const { redis } = getRedisClient();
  if (!redis) return null;

  const raw = await redis.get<StoredDocumentWrapper | PanelState>(mainKey(panel));
  if (!raw) return null;

  let state: PanelState;
  if ("__chunked" in raw && raw.state) {
    state = { ...raw.state };
    if (raw.__chunked && Array.isArray(raw.chunks) && raw.chunks.length > 0) {
      const values = await Promise.all(
        raw.chunks.map((sec) => redis.get<unknown>(sectionKey(panel, sec)))
      );
      for (let i = 0; i < raw.chunks.length; i++) {
        const sec = raw.chunks[i];
        const val = values[i];
        if (sec && val !== null && val !== undefined) {
          (state as unknown as Record<string, unknown>)[sec] = val;
        }
      }
    }
  } else {
    state = raw as PanelState;
  }

  // Merge recent monthly login/logout server events if not already present
  const monthKey = `dy:${panel}:log:${new Date().toISOString().slice(0, 7)}`;
  const serverEvents = await redis.get<ActivityEvent[]>(monthKey);
  if (Array.isArray(serverEvents) && serverEvents.length > 0) {
    const existingIds = new Set((state.activityLog || []).map((e) => e.id));
    const missing = serverEvents.filter((e) => e && e.id && !existingIds.has(e.id));
    if (missing.length > 0) {
      state.activityLog = [...missing, ...(state.activityLog || [])]
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 500);
    }
  }

  // Refresh 400-day TTL on read
  await redis.expire(mainKey(panel), TTL_400_DAYS_SEC);
  return state;
}

async function writeServerState(panel: PanelType, state: PanelState): Promise<void> {
  const { redis } = getRedisClient();
  if (!redis) {
    throw new Error("Redis is not configured");
  }

  const serialized = JSON.stringify(state);
  if (serialized.length <= CHUNK_THRESHOLD_BYTES) {
    await redis.set(mainKey(panel), state, { ex: TTL_400_DAYS_SEC });
    return;
  }

  // Chunk large sections into dy:{panel}:sec:{name}
  const baseClone = { ...state } as unknown as Record<string, unknown>;
  const chunked: string[] = [];

  for (const sec of CHUNKABLE_SECTIONS) {
    const val = baseClone[sec];
    if (val !== undefined) {
      chunked.push(sec);
      await redis.set(sectionKey(panel, sec), val, { ex: TTL_400_DAYS_SEC });
      if (sec === "journal") {
        baseClone[sec] = { entries: [] };
      } else if (sec === "girlLegacyModules") {
        baseClone[sec] = undefined;
      } else {
        baseClone[sec] = [];
      }
    }
  }

  const wrapper: StoredDocumentWrapper = {
    __chunked: true,
    chunks: chunked,
    state: baseClone as unknown as PanelState,
  };
  await redis.set(mainKey(panel), wrapper, { ex: TTL_400_DAYS_SEC });
}

const putBodySchema = z.object({
  baseRev: z.number().int().min(0),
  state: panelStateSchema,
});

export async function GET(request: NextRequest) {
  const claims = await getAuthenticatedSession(request);
  if (!claims) {
    return NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 });
  }

  const requestedPanel = request.nextUrl.searchParams.get("panel");
  if (requestedPanel && requestedPanel !== claims.panel) {
    return NextResponse.json(
      { ok: false, error: "دسترسی به داده‌های پنل دیگر مجاز نیست" },
      { status: 403 }
    );
  }

  const { mode } = getRedisClient();
  if (mode === "local-only") {
    return NextResponse.json({
      ok: true,
      storageMode: "local-only",
      state: null,
    });
  }

  const state = await readServerState(claims.panel);
  return NextResponse.json({
    ok: true,
    storageMode: "redis",
    state,
  });
}

export async function PUT(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر است" }, { status: 403 });
  }

  const claims = await getAuthenticatedSession(request);
  if (!claims) {
    return NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ ok: false, error: "فرمت درخواست نامعتبر است" }, { status: 415 });
  }

  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "حجم داده‌ها بیش از ۲ مگابایت است" },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ ok: false, error: "بدنه JSON نامعتبر است" }, { status: 400 });
  }

  const parsed = putBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "ساختار داده‌های ارسالی معتبر نیست" },
      { status: 400 }
    );
  }

  // Never trust client panel; enforce session panel
  if (parsed.data.state.panel !== claims.panel) {
    return NextResponse.json(
      { ok: false, error: "امکان نوشتن در پنل دیگر وجود ندارد" },
      { status: 403 }
    );
  }

  const { mode } = getRedisClient();
  if (mode === "local-only") {
    return NextResponse.json(
      { ok: false, storageMode: "local-only", error: "Redis پیکربندی نشده است" },
      { status: 503 }
    );
  }

  const existing = await readServerState(claims.panel);
  if (existing && existing.rev !== parsed.data.baseRev) {
    return NextResponse.json(
      {
        ok: false,
        conflict: true,
        error: "تداخل همگام‌سازی: نسخه جدیدتری روی سرور وجود دارد",
        serverState: existing,
      },
      { status: 409 }
    );
  }

  const nextRev = (existing?.rev ?? parsed.data.baseRev) + 1;
  const nextState: PanelState = {
    ...(parsed.data.state as PanelState),
    panel: claims.panel,
    rev: nextRev,
    updatedAt: new Date().toISOString(),
  };

  await writeServerState(claims.panel, nextState);

  return NextResponse.json({
    ok: true,
    storageMode: "redis",
    rev: nextRev,
    syncedAt: nextState.updatedAt,
  });
}
