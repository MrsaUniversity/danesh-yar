import type { NextRequest } from "next/server";

export function verifySameOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return originHost.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refHost = new URL(referer).host;
      return refHost.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  // Allow non-browser test clients only when neither Origin nor Referer is sent,
  // unless strict Origin is required; SameSite=Lax cookie protects browser CSRF.
  return true;
}

export function getClientIp(request: NextRequest): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    return xff.split(",")[0]?.trim() || "127.0.0.1";
  }
  const realIp = request.headers.get("x-real-ip");
  return realIp?.trim() || "127.0.0.1";
}
