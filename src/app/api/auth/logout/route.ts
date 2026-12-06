import { NextResponse, type NextRequest } from "next/server";
import { verifySameOrigin } from "@/core/auth/csrf";
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/core/auth/jwt";
import { revokeSession, summarizeUserAgent } from "@/core/auth/sessions";
import { getRedisClient } from "@/core/storage/redis";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر است" }, { status: 403 });
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const claims = await verifySessionToken(token);
    if (claims) {
      await revokeSession(claims.panel, claims.jti, claims.exp);
      const { redis } = getRedisClient();
      if (redis) {
        const nowIso = new Date().toISOString();
        const monthKey = `dy:${claims.panel}:log:${nowIso.slice(0, 7)}`;
        const existing = (await redis.get<unknown[]>(monthKey)) || [];
        const updated = [
          {
            id: crypto.randomUUID(),
            type: "logout",
            timestamp: nowIso,
            payload: {
              panel: claims.panel,
              userAgent: summarizeUserAgent(request.headers.get("user-agent")),
            },
          },
          ...existing,
        ].slice(0, 1000);
        await redis.set(monthKey, updated, { ex: 400 * 24 * 60 * 60 });
      }
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    ...buildSessionCookieOptions(0),
    value: "",
  });
  return response;
}
