import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifySameOrigin, getClientIp } from "@/core/auth/csrf";
import { checkLoginLockout, clearLoginLockout, recordLoginFailure } from "@/core/auth/rateLimit";
import { constantTimeDelayMs, verifyCredentials } from "@/core/auth/verify";
import { buildSessionCookieOptions, signSessionToken } from "@/core/auth/jwt";
import { registerActiveSession, summarizeUserAgent } from "@/core/auth/sessions";
import { getRedisClient } from "@/core/storage/redis";

const loginSchema = z.object({
  username: z.string().trim().min(1, "نام کاربری الزامی است").max(120),
  password: z.string().min(1, "رمز عبور الزامی است").max(256),
  remember: z.boolean().optional().default(false),
});

const GENERIC_ERROR = "نام کاربری یا رمز عبور اشتباه است";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر است" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ ok: false, error: "فرمت درخواست نامعتبر است" }, { status: 415 });
  }

  const rawText = await request.text();
  if (rawText.length > 8192) {
    return NextResponse.json(
      { ok: false, error: "حجم درخواست بیش از حد مجاز است" },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ ok: false, error: "بدنه JSON نامعتبر است" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: GENERIC_ERROR }, { status: 400 });
  }

  const { username, password, remember } = parsed.data;
  const ip = getClientIp(request);

  const lockout = await checkLoginLockout(ip, username);
  if (lockout.locked) {
    return NextResponse.json(
      {
        ok: false,
        error: lockout.message,
        locked: true,
        remainingMinutes: lockout.remainingMinutes,
        inMemoryFallback: lockout.inMemoryFallback,
      },
      { status: 429 }
    );
  }

  let account = null;
  try {
    account = await verifyCredentials(username, password);
  } catch (err) {
    console.error("Auth env validation failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { ok: false, error: "پیکربندی احراز هویت سرور کامل نیست" },
      { status: 500 }
    );
  }

  if (!account) {
    await constantTimeDelayMs(200, 500);
    const failState = await recordLoginFailure(ip, username);
    if (failState.locked) {
      return NextResponse.json(
        {
          ok: false,
          error: failState.message,
          locked: true,
          remainingMinutes: failState.remainingMinutes,
          inMemoryFallback: failState.inMemoryFallback,
        },
        { status: 429 }
      );
    }
    return NextResponse.json({ ok: false, error: GENERIC_ERROR }, { status: 401 });
  }

  await clearLoginLockout(ip, username);

  const jti = crypto.randomUUID();
  const { token, maxAge, expiresAt } = await signSessionToken({
    username: account.username,
    panel: account.panel,
    jti,
    remember,
  });

  const nowIso = new Date().toISOString();
  const userAgentSummary = summarizeUserAgent(request.headers.get("user-agent"));

  await registerActiveSession(account.panel, {
    jti,
    userAgent: userAgentSummary,
    createdAt: nowIso,
    lastSeenAt: nowIso,
    expiresAt,
    remember,
  });

  // Record login event to server activity log if Redis is configured
  const { redis } = getRedisClient();
  if (redis) {
    const monthKey = `dy:${account.panel}:log:${nowIso.slice(0, 7)}`;
    const existing = (await redis.get<unknown[]>(monthKey)) || [];
    const updated = [
      {
        id: crypto.randomUUID(),
        type: "login",
        timestamp: nowIso,
        payload: { panel: account.panel, userAgent: userAgentSummary, remember },
      },
      ...existing,
    ].slice(0, 1000);
    await redis.set(monthKey, updated, { ex: 400 * 24 * 60 * 60 });
  }

  const response = NextResponse.json({
    ok: true,
    panel: account.panel,
    redirectTo: account.panel === "girl" ? "/girl" : "/boy",
    passwordIsDefault: account.passwordIsDefault,
    userAgentSummary,
    expiresAt,
  });

  response.cookies.set({
    ...buildSessionCookieOptions(maxAge),
    value: token,
  });

  return response;
}
