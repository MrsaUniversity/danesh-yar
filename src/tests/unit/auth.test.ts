// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from "vitest";
import bcrypt from "bcryptjs";
import {
  DEFAULT_DURATION_SECONDS,
  REMEMBER_DURATION_SECONDS,
  shouldRenewSession,
  signSessionToken,
  verifySessionToken,
} from "@/core/auth/jwt";
import {
  __resetRateLimitMemoryForTests,
  checkLoginLockout,
  clearLoginLockout,
  computeLockDurationMinutes,
  recordLoginFailure,
} from "@/core/auth/rateLimit";
import { verifyCredentials } from "@/core/auth/verify";
import { validateEnv } from "@/core/config/env";

describe("Auth & Lockout Security", () => {
  const testGirlPass = "TestGirl#Sec99";
  const testBoyPass = "TestBoy#Sec88";

  beforeEach(() => {
    __resetRateLimitMemoryForTests();
    vi.stubEnv("AUTH_SECRET", "0123456789abcdef0123456789abcdef0123456789abcdef");
    vi.stubEnv("GIRL_USERNAME", "mrsa");
    vi.stubEnv("GIRL_PASSWORD_HASH", bcrypt.hashSync(testGirlPass, 4));
    vi.stubEnv("BOY_USERNAME", "hatef");
    vi.stubEnv("BOY_PASSWORD_HASH", bcrypt.hashSync(testBoyPass, 4));
    vi.stubEnv("PASSWORD_IS_DEFAULT", "false");
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("KV_REST_API_TOKEN", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  });

  it("validates env and rejects short AUTH_SECRET", () => {
    expect(validateEnv().ok).toBe(true);
    vi.stubEnv("AUTH_SECRET", "too-short");
    const bad = validateEnv();
    expect(bad.ok).toBe(false);
  });

  it("verifies username case-insensitively and password case-sensitively", async () => {
    const okGirl = await verifyCredentials("MRSA", testGirlPass);
    expect(okGirl?.panel).toBe("girl");

    const wrongCasePass = await verifyCredentials("mrsa", testGirlPass.toLowerCase());
    expect(wrongCasePass).toBeNull();

    const okBoy = await verifyCredentials("HaTeF", testBoyPass);
    expect(okBoy?.panel).toBe("boy");

    const unknown = await verifyCredentials("nobody", testGirlPass);
    expect(unknown).toBeNull();
  });

  it("signs and verifies JWT with 12h vs 365d expiry and sliding renewal", async () => {
    const shortRes = await signSessionToken({
      username: "mrsa",
      panel: "girl",
      jti: "jti-1",
      remember: false,
    });
    expect(shortRes.maxAge).toBe(DEFAULT_DURATION_SECONDS);
    const claims = await verifySessionToken(shortRes.token);
    expect(claims?.panel).toBe("girl");
    expect(claims?.jti).toBe("jti-1");
    expect(shouldRenewSession(claims!)).toBe(false);

    const longRes = await signSessionToken({
      username: "hatef",
      panel: "boy",
      jti: "jti-2",
      remember: true,
    });
    expect(longRes.maxAge).toBe(REMEMBER_DURATION_SECONDS);

    // Simulate > 50% elapsed
    const halfExpiredClaims = {
      ...claims!,
      iat: Math.floor(Date.now() / 1000) - 10 * 3600,
      exp: Math.floor(Date.now() / 1000) + 2 * 3600,
    };
    expect(shouldRenewSession(halfExpiredClaims)).toBe(true);
  });

  it("locks after 5 failed attempts for 15 minutes and doubles on repeat up to 24h", async () => {
    expect(computeLockDurationMinutes(1)).toBe(15);
    expect(computeLockDurationMinutes(2)).toBe(30);
    expect(computeLockDurationMinutes(3)).toBe(60);
    expect(computeLockDurationMinutes(10)).toBe(1440);

    const t0 = 1_700_000_000_000;
    for (let i = 1; i <= 4; i++) {
      const res = await recordLoginFailure("1.2.3.4", "mrsa", t0 + i * 1000);
      expect(res.locked).toBe(false);
    }

    const fifth = await recordLoginFailure("1.2.3.4", "mrsa", t0 + 5000);
    expect(fifth.locked).toBe(true);
    expect(fifth.remainingMinutes).toBe(15);
    expect(fifth.message).toContain("۱۵");

    const checked = await checkLoginLockout("1.2.3.4", "MRSA", t0 + 6000);
    expect(checked.locked).toBe(true);

    // Simulate lock expiration and 5 more failures -> 30 minutes
    const t1 = t0 + 16 * 60_000;
    for (let i = 1; i <= 4; i++) {
      await recordLoginFailure("1.2.3.4", "mrsa", t1 + i * 1000);
    }
    const repeatLock = await recordLoginFailure("1.2.3.4", "mrsa", t1 + 5000);
    expect(repeatLock.locked).toBe(true);
    expect(repeatLock.remainingMinutes).toBe(30);
    expect(repeatLock.message).toContain("۳۰");

    await clearLoginLockout("1.2.3.4", "mrsa");
    const afterClear = await checkLoginLockout("1.2.3.4", "mrsa");
    expect(afterClear.locked).toBe(false);
  });
});
