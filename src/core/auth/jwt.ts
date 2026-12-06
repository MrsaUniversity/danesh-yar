import { SignJWT, jwtVerify } from "jose";
import type { PanelType } from "@/themes/types";
import { getAuthSecretBytes } from "@/core/config/env";

export const SESSION_COOKIE_NAME = "dy_session";
export const REMEMBER_DURATION_SECONDS = 365 * 24 * 60 * 60; // 365 days
export const DEFAULT_DURATION_SECONDS = 12 * 60 * 60; // 12 hours

export interface SessionClaims {
  sub: string;
  panel: PanelType;
  jti: string;
  remember: boolean;
  iat: number;
  exp: number;
}

export async function signSessionToken(params: {
  username: string;
  panel: PanelType;
  jti: string;
  remember: boolean;
}): Promise<{ token: string; maxAge: number; expiresAt: number }> {
  const maxAge = params.remember ? REMEMBER_DURATION_SECONDS : DEFAULT_DURATION_SECONDS;
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + maxAge;

  const token = await new SignJWT({
    panel: params.panel,
    remember: params.remember,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(params.username)
    .setJti(params.jti)
    .setIssuedAt(nowSec)
    .setExpirationTime(expSec)
    .sign(getAuthSecretBytes());

  return {
    token,
    maxAge,
    expiresAt: expSec * 1000,
  };
}

export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecretBytes(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.panel !== "girl" && payload.panel !== "boy") ||
      typeof payload.jti !== "string" ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      panel: payload.panel,
      jti: payload.jti,
      remember: Boolean(payload.remember),
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function shouldRenewSession(claims: SessionClaims): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  const totalLife = claims.exp - claims.iat;
  const remaining = claims.exp - nowSec;
  if (totalLife <= 0 || remaining <= 0) return false;
  return remaining < totalLife * 0.5;
}

export function buildSessionCookieOptions(maxAge: number) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
