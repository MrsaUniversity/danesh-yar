import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken, type SessionClaims } from "@/core/auth/jwt";
import { isSessionRevoked, touchActiveSession } from "@/core/auth/sessions";

export async function getAuthenticatedSession(request: NextRequest): Promise<SessionClaims | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const revoked = await isSessionRevoked(claims.panel, claims.jti, claims.iat);
  if (revoked) return null;

  await touchActiveSession(claims.panel, claims.jti);
  return claims;
}
