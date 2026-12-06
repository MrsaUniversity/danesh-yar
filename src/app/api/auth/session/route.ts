import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/core/auth/csrf";
import { buildSessionCookieOptions, signSessionToken } from "@/core/auth/jwt";
import { getAuthenticatedSession } from "@/core/auth/requestSession";
import {
  listActiveSessions,
  revokeAllPanelSessions,
  touchActiveSession,
} from "@/core/auth/sessions";
import { getRedisClient } from "@/core/storage/redis";

const sessionActionSchema = z.object({
  action: z.enum(["extend", "logout-all"]),
});

export async function GET(request: NextRequest) {
  const claims = await getAuthenticatedSession(request);
  if (!claims) {
    return NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 });
  }

  const sessions = await listActiveSessions(claims.panel);
  const { mode } = getRedisClient();

  return NextResponse.json({
    ok: true,
    panel: claims.panel,
    username: claims.sub,
    jti: claims.jti,
    remember: claims.remember,
    expiresAt: claims.exp * 1000,
    passwordIsDefault: process.env.PASSWORD_IS_DEFAULT === "true",
    activeSessions: sessions,
    storageMode: mode,
    inMemoryFallback: mode === "local-only",
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر است" }, { status: 403 });
  }

  const claims = await getAuthenticatedSession(request);
  if (!claims) {
    return NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "بدنه JSON نامعتبر است" }, { status: 400 });
  }

  const parsed = sessionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "عملیات نامعتبر است" }, { status: 400 });
  }

  if (parsed.data.action === "logout-all") {
    await revokeAllPanelSessions(claims.panel);
    const res = NextResponse.json({ ok: true, loggedOutAll: true });
    res.cookies.set({ ...buildSessionCookieOptions(0), value: "" });
    return res;
  }

  // Extend session
  const { token, maxAge, expiresAt } = await signSessionToken({
    username: claims.sub,
    panel: claims.panel,
    jti: claims.jti,
    remember: claims.remember,
  });
  await touchActiveSession(claims.panel, claims.jti, expiresAt);

  const res = NextResponse.json({ ok: true, expiresAt });
  res.cookies.set({ ...buildSessionCookieOptions(maxAge), value: token });
  return res;
}
