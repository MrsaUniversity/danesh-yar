import { NextResponse, type NextRequest } from "next/server";
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  shouldRenewSession,
  signSessionToken,
  verifySessionToken,
} from "@/core/auth/jwt";
import { getRedisClient } from "@/core/storage/redis";

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

async function isRevokedInRedis(panel: string, jti: string, iat: number): Promise<boolean> {
  const { redis } = getRedisClient();
  if (!redis) return false;
  try {
    const [denied, revokeBefore] = await Promise.all([
      redis.get<string>(`dy:auth:deny:${jti}`),
      redis.get<number>(`dy:auth:revoke_before:${panel}`),
    ]);
    if (denied) return true;
    if (revokeBefore && iat * 1000 < revokeBefore) return true;
    return false;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const isGirlPath = pathname === "/girl" || pathname.startsWith("/girl/");
  const isBoyPath = pathname === "/boy" || pathname.startsWith("/boy/");
  const isProtectedApi =
    pathname.startsWith("/api/state") ||
    pathname.startsWith("/api/export") ||
    pathname.startsWith("/api/auth/session");
  const isLoginPage = pathname === "/";

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  let claims = token ? await verifySessionToken(token) : null;
  if (claims) {
    const revoked = await isRevokedInRedis(claims.panel, claims.jti, claims.iat);
    if (revoked) {
      claims = null;
    }
  }

  const applyCsp = (res: NextResponse) => {
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  // Protected API routes
  if (isProtectedApi) {
    if (!claims) {
      return applyCsp(NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 }));
    }
    const requestedPanel = searchParams.get("panel");
    if (requestedPanel && requestedPanel !== claims.panel) {
      return applyCsp(
        NextResponse.json({ ok: false, error: "دسترسی به این پنل مجاز نیست" }, { status: 403 })
      );
    }
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    if (shouldRenewSession(claims)) {
      const renewed = await signSessionToken({
        username: claims.sub,
        panel: claims.panel,
        jti: claims.jti,
        remember: claims.remember,
      });
      res.cookies.set({ ...buildSessionCookieOptions(renewed.maxAge), value: renewed.token });
    }
    return applyCsp(res);
  }

  // Protected panel pages
  if (isGirlPath || isBoyPath) {
    if (!claims) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return applyCsp(NextResponse.redirect(url));
    }

    const ownPrefix = claims.panel === "girl" ? "/girl" : "/boy";
    if ((isGirlPath && claims.panel !== "girl") || (isBoyPath && claims.panel !== "boy")) {
      const url = request.nextUrl.clone();
      url.pathname = ownPrefix;
      url.search = "";
      return applyCsp(NextResponse.redirect(url));
    }

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    if (shouldRenewSession(claims)) {
      const renewed = await signSessionToken({
        username: claims.sub,
        panel: claims.panel,
        jti: claims.jti,
        remember: claims.remember,
      });
      res.cookies.set({ ...buildSessionCookieOptions(renewed.maxAge), value: renewed.token });
    }
    return applyCsp(res);
  }

  // Already logged in visiting "/" -> redirect to own panel
  if (isLoginPage && claims) {
    const url = request.nextUrl.clone();
    url.pathname = claims.panel === "girl" ? "/girl" : "/boy";
    url.search = "";
    return applyCsp(NextResponse.redirect(url));
  }

  return applyCsp(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|art/|fonts/|robots.txt).*)"],
};
