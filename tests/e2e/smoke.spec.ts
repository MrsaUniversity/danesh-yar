import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const GIRL_USER = process.env.E2E_GIRL_USER || "mrsa";
const GIRL_PASS = process.env.E2E_GIRL_PASS || "";
const BOY_USER = process.env.E2E_BOY_USER || "hatef";
const BOY_PASS = process.env.E2E_BOY_PASS || "";
const SHOT_DIR = path.join(process.cwd(), "test-results", "screenshots");

async function loginThroughUi(page: Page, username: string, password: string) {
  await page.goto("/");
  await page.getByLabel("نام کاربری").fill(username);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
}

async function dismissWelcomeIfPresent(page: Page) {
  const modalBtn = page.getByRole("button", { name: "شروع مطالعه" });
  await expect(modalBtn).toBeVisible({ timeout: 8000 });
  await modalBtn.click();
  await expect(modalBtn).toBeHidden({ timeout: 4000 });
}

test.describe("DaneshYar E2E Suite", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test("unauthenticated redirects, login failure, case-insensitive login, cross-panel isolation", async ({
    page,
  }) => {
    // 1. Unauthenticated access to protected routes redirects to /
    await page.goto("/girl");
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/boy");
    await expect(page).toHaveURL(/\/$/);

    // 2. Wrong password shows generic Persian error banner
    await loginThroughUi(page, GIRL_USER, "WrongPassword#999");
    await expect(page.getByText("نام کاربری یا رمز عبور اشتباه است")).toBeVisible();

    // 3. Forgot password modal explains Environment Variables flow
    await page.getByRole("button", { name: "فراموشی رمز عبور؟" }).click();
    await expect(page.getByText(/Environment Variables/)).toBeVisible();
    await page.getByRole("button", { name: "متوجه شدم" }).click();

    // 4. Case-insensitive girl login redirects to /girl
    await loginThroughUi(page, GIRL_USER.toUpperCase(), GIRL_PASS);
    await expect(page).toHaveURL(/\/girl$/);
    await dismissWelcomeIfPresent(page);
    await expect(page.getByText("سلام، مرسا جان!")).toBeVisible();

    // 5. Girl user cannot open /boy (redirected back to /girl)
    await page.goto("/boy");
    await expect(page).toHaveURL(/\/girl$/);

    // 6. Logout and login as boy -> /boy, cannot open /girl
    await page.getByRole("button", { name: "خروج از حساب" }).click();
    await expect(page).toHaveURL(/\/$/);

    await loginThroughUi(page, BOY_USER, BOY_PASS);
    await expect(page).toHaveURL(/\/boy$/);
    await dismissWelcomeIfPresent(page);
    await expect(page.getByText("سلام، هاتف جان!")).toBeVisible();

    await page.goto("/girl");
    await expect(page).toHaveURL(/\/boy$/);

    // 7. Boy courses page has NO girl integrated modules
    await page.goto("/boy/courses");
    await expect(page.getByText("حقوق تجارت بین‌الملل")).toHaveCount(0);
    await expect(page.getByText("مقاله نفتی (IOCs)")).toHaveCount(0);
  });

  test("task persistence across refresh, offline edit & reconnect sync, night mode & sidebar toggle", async ({
    page,
    context,
  }) => {
    // Back /api/state with an in-memory store to verify offline->online PUT sync deterministically
    let serverState: Record<string, unknown> | null = null;
    let putCount = 0;

    await context.route("**/api/state**", async (route) => {
      const req = route.request();
      if (req.method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            storageMode: "redis",
            state: serverState,
          }),
        });
        return;
      }
      if (req.method() === "PUT") {
        putCount++;
        const body = req.postDataJSON() as { baseRev: number; state: Record<string, unknown> };
        const nextRev = ((serverState?.rev as number) ?? body.baseRev ?? 0) + 1;
        serverState = { ...body.state, rev: nextRev, updatedAt: new Date().toISOString() };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            storageMode: "redis",
            rev: nextRev,
            syncedAt: new Date().toISOString(),
          }),
        });
        return;
      }
      await route.continue();
    });

    await loginThroughUi(page, GIRL_USER, GIRL_PASS);
    await expect(page).toHaveURL(/\/girl$/);
    await dismissWelcomeIfPresent(page);

    // Create a task and verify persistence across page reload
    await page.goto("/girl/tasks");
    await page.getByRole("button", { name: "افزودن کار جدید" }).click();
    await page.locator("#t-title").fill("مطالعه فصل دوم حقوق نفت");
    await page.getByRole("button", { name: "ذخیره" }).click();
    await expect(page.getByText("مطالعه فصل دوم حقوق نفت")).toBeVisible();

    await page.reload();
    await expect(page.getByText("مطالعه فصل دوم حقوق نفت")).toBeVisible();

    // Go offline -> create another task -> verify offline badge -> reconnect -> verify synced PUT
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));

    await page.getByRole("button", { name: "افزودن کار جدید" }).click();
    await page.locator("#t-title").fill("تکلیف آفلاین قابل همگام‌سازی");
    await page.getByRole("button", { name: "ذخیره" }).click();
    await expect(page.getByText("تکلیف آفلاین قابل همگام‌سازی")).toBeVisible();
    await expect(page.getByText("آفلاین").first()).toBeVisible();

    const putsBeforeOnline = putCount;
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => putCount, { timeout: 10_000 }).toBeGreaterThan(putsBeforeOnline);
    await expect(page.getByText("ذخیره شد").first()).toBeVisible({ timeout: 10_000 });

    // Night mode toggle persists across reload
    await page.getByRole("button", { name: "تغییر به حالت شب" }).click();
    await expect(page.locator('html[data-theme="girl"]')).toHaveAttribute("data-mode", "night");
    await page.reload();
    await expect(page.locator('html[data-theme="girl"]')).toHaveAttribute("data-mode", "night");

    // Disable a sidebar section in Settings and confirm it disappears from sidebar
    await page.goto("/girl/settings");
    await page.getByRole("tab", { name: "بخش‌ها و ویجت‌ها" }).click();
    const notesSwitch = page.getByRole("switch", { name: "فعال‌سازی جزوه و یادداشت‌ها" });
    await notesSwitch.click();
    await expect(
      page.locator('[data-slot="sidebar"]').getByRole("link", { name: "جزوه و یادداشت‌ها" })
    ).toHaveCount(0);
    // Re-enable for cleanliness
    await notesSwitch.click();
    await expect(
      page.locator('[data-slot="sidebar"]').getByRole("link", { name: "جزوه و یادداشت‌ها" })
    ).toBeVisible();

    // Second login triggers Welcome-back Preview modal
    await page.getByRole("button", { name: "خروج از حساب" }).click();
    await expect(page).toHaveURL(/\/$/);
    await loginThroughUi(page, GIRL_USER, GIRL_PASS);
    await expect(page).toHaveURL(/\/girl$/);
    await expect(page.getByText(/خوش برگشتی، مرسا جان/)).toBeVisible({ timeout: 8000 });
    await dismissWelcomeIfPresent(page);
  });

  test("PDF and XLSX exports download valid non-empty files", async ({ page }) => {
    await loginThroughUi(page, BOY_USER, BOY_PASS);
    await expect(page).toHaveURL(/\/boy$/);
    await dismissWelcomeIfPresent(page);

    await page.goto("/boy/tasks");
    // Export XLSX via header dropdown
    await page.getByRole("button", { name: "خروجی" }).click();
    const [xlsxDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Excel/i }).click(),
    ]);
    expect(xlsxDownload.suggestedFilename()).toMatch(/\.xlsx$/);
    const xlsxPath = await xlsxDownload.path();
    expect(xlsxPath).toBeTruthy();
    const xlsxBytes = fs.readFileSync(xlsxPath!);
    expect(xlsxBytes.length).toBeGreaterThan(500);
    expect(xlsxBytes.subarray(0, 2).toString("utf8")).toBe("PK");

    // Export PDF via header dropdown
    await page.getByRole("button", { name: "خروجی" }).click();
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /PDF/i }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.length).toBeGreaterThan(1000);
    expect(pdfBytes.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  test("girl integrated HTML modules render verbatim titles, paragraphs, footnotes, and quizzes", async ({
    page,
  }) => {
    await loginThroughUi(page, GIRL_USER, GIRL_PASS);
    await expect(page).toHaveURL(/\/girl$/);
    await dismissWelcomeIfPresent(page);

    // 1. Petroleum Disputes App
    await page.goto("/girl/courses?module=oil-disputes");
    await expect(
      page.getByText(/Resolution of Disputes Arising from International Petroleum/).first()
    ).toBeVisible();

    // Open full bilingual text tab (check first and last sections/paragraphs)
    await page.getByRole("button", { name: /متن دوزبانه/ }).click();
    await expect(
      page.getByText(/The resolution of disputes involving international/)
    ).toBeVisible();
    await expect(page.getByText(/6\. Conclusion/)).toBeVisible();
    await expect(page.getByText(/In a nutshell, in arbitration parties choose/)).toBeVisible();

    // Open Footnotes tab
    await page.getByRole("button", { name: /پانویس‌ها و ارجاعات/ }).click();
    await expect(page.getByText(/The Arbitration and Mediation Act/)).toBeVisible();

    // 2. Trade Law App
    await page.goto("/girl/courses?module=trade-law");
    await expect(page.getByText(/International trade law constitutes the body of/)).toBeVisible();
    await expect(page.getByText(/In sum, international contract law is best/)).toBeVisible();

    // Open Quiz & Games tab and start a quiz to confirm verbatim question renders
    await page.getByRole("tab", { name: /آزمون و بازی/ }).click();
    await page.getByRole("button", { name: /شروع آزمون عادی/ }).click();
    await expect(page.getByText(/امتیاز/)).toBeVisible();
  });

  test("accessibility scans (axe-core) & responsive viewport screenshots (375, 768, 1280)", async ({
    page,
  }) => {
    const viewports = [
      { name: "mobile-375", width: 375, height: 812 },
      { name: "tablet-768", width: 768, height: 1024 },
      { name: "desktop-1280", width: 1280, height: 800 },
    ];

    // Login page responsive + axe
    await page.goto("/");
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.screenshot({ path: path.join(SHOT_DIR, `login-${vp.name}.png`), fullPage: false });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `horizontal overflow on login at ${vp.name}`).toBe(false);
    }

    const loginAxe = await new AxeBuilder({ page }).analyze();
    const loginCritical = loginAxe.violations.filter((v) => v.impact === "critical");
    expect(loginCritical, JSON.stringify(loginCritical, null, 2)).toEqual([]);

    // Girl dashboard responsive + axe + settings axe
    await page.setViewportSize({ width: 1280, height: 800 });
    await loginThroughUi(page, GIRL_USER, GIRL_PASS);
    await expect(page).toHaveURL(/\/girl$/);
    await dismissWelcomeIfPresent(page);

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.screenshot({ path: path.join(SHOT_DIR, `girl-${vp.name}.png`), fullPage: false });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `horizontal overflow on girl dashboard at ${vp.name}`).toBe(false);
    }

    const girlAxe = await new AxeBuilder({ page }).analyze();
    const girlCritical = girlAxe.violations.filter((v) => v.impact === "critical");
    expect(girlCritical, JSON.stringify(girlCritical, null, 2)).toEqual([]);

    await page.goto("/girl/settings");
    const settingsAxe = await new AxeBuilder({ page }).analyze();
    const settingsCritical = settingsAxe.violations.filter((v) => v.impact === "critical");
    expect(settingsCritical, JSON.stringify(settingsCritical, null, 2)).toEqual([]);

    // Logout and capture Boy dashboard at all 3 viewports + axe
    await page.getByRole("button", { name: "خروج از حساب" }).click();
    await expect(page).toHaveURL(/\/$/);
    await loginThroughUi(page, BOY_USER, BOY_PASS);
    await expect(page).toHaveURL(/\/boy$/);
    await dismissWelcomeIfPresent(page);

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.screenshot({ path: path.join(SHOT_DIR, `boy-${vp.name}.png`), fullPage: false });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `horizontal overflow on boy dashboard at ${vp.name}`).toBe(false);
    }

    const boyAxe = await new AxeBuilder({ page }).analyze();
    const boyCritical = boyAxe.violations.filter((v) => v.impact === "critical");
    expect(boyCritical, JSON.stringify(boyCritical, null, 2)).toEqual([]);
  });
});
