import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { defineConfig, devices } from "@playwright/test";

if (process.env.E2E_BOOTSTRAP_DONE !== "1") {
  process.env.E2E_BOOTSTRAP_DONE = "1";
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = crypto.randomBytes(48).toString("hex");
  }
  if (!process.env.E2E_GIRL_USER) process.env.E2E_GIRL_USER = "mrsa";
  if (!process.env.E2E_BOY_USER) process.env.E2E_BOY_USER = "hatef";
  if (!process.env.E2E_GIRL_PASS || !process.env.GIRL_PASSWORD_HASH) {
    const pass = `e2e-g-${crypto.randomBytes(12).toString("hex")}`;
    process.env.E2E_GIRL_PASS = pass;
    process.env.GIRL_PASSWORD_HASH = bcrypt.hashSync(pass, 8);
  }
  if (!process.env.E2E_BOY_PASS || !process.env.BOY_PASSWORD_HASH) {
    const pass = `e2e-b-${crypto.randomBytes(12).toString("hex")}`;
    process.env.E2E_BOY_PASS = pass;
    process.env.BOY_PASSWORD_HASH = bcrypt.hashSync(pass, 8);
  }
  process.env.GIRL_USERNAME = process.env.E2E_GIRL_USER;
  process.env.BOY_USERNAME = process.env.E2E_BOY_USER;
  process.env.PASSWORD_IS_DEFAULT = "false";
}

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run start -- -p 3100",
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NODE_ENV: "production",
      AUTH_SECRET: process.env.AUTH_SECRET!,
      GIRL_USERNAME: process.env.GIRL_USERNAME!,
      GIRL_PASSWORD_HASH: process.env.GIRL_PASSWORD_HASH!,
      BOY_USERNAME: process.env.BOY_USERNAME!,
      BOY_PASSWORD_HASH: process.env.BOY_PASSWORD_HASH!,
      PASSWORD_IS_DEFAULT: "false",
    },
  },
});
