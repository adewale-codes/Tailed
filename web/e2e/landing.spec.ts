import { expect, test, type Page } from "@playwright/test";
import { motionRecorder, resetLimits, takeMotionEvents, visible } from "./helpers";

/**
 * Tallied is a financial document verification product: a landing page at "/", the upload page at
 * "/check", and wording that never assumes the applicant is a tenant.
 */

const TENANCY = /tenant|landlord|letting agent/i;
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const USE_CASES = [
  "Tenants and landlords",
  "Loans and credit",
  "Mortgage brokers",
  "Car and asset finance",
  "Buy now, pay later",
  "Fintech onboarding",
  "Employers and HR",
  "Accountants and advisers",
];

test.beforeEach(() => resetLimits());

async function inViewport(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= -1 && r.top < window.innerHeight;
  });
}

test.describe("landing page", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("hero, what it catches, how it works, use cases, privacy and a final call to action", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Tallied | Verify bank statements and payslips in minutes");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verify bank statements and payslips in minutes.");
    await expect(page.getByText("Get the document part of KYC done in minutes, not days.")).toBeVisible();
    await expect(page.getByText(/spots edited and AI-generated documents/)).toBeVisible();

    const section = (name: string) => page.getByRole("region", { name });
    await expect(section("Catch what a quick read misses").getByRole("listitem")).toHaveCount(6);
    await expect(section("How it works").getByRole("listitem")).toHaveCount(3);
    const useCases = section("Wherever someone's income has to be real").getByRole("heading", { level: 3 });
    await expect(useCases).toHaveText(USE_CASES);
    await expect(section("Our privacy promises").getByRole("heading", { level: 3 })).toHaveCount(4);
    await expect(section("See it work in two minutes")).toBeVisible();
    // The example report is decoration: hidden from screen readers, so its made-up flags aren't read out.
    await expect(page.getByText("Example report")).toBeVisible();
    await expect(page.locator('[aria-hidden="true"]', { hasText: "Example report" })).toHaveCount(1);
  });

  test("'Check documents free' opens the upload page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Check documents free" }).first().click();
    await page.waitForURL(/\/check$/);
    await expect(page).toHaveTitle("Verify bank statements and payslips | Tallied");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verify bank statements and payslips");
  });

  test("'Try a sample' jumps straight to the samples on the upload page", async ({ page }) => {
    for (const name of ["Try a sample, no upload needed", "Try a sample"]) {
      await page.goto("/");
      await page.getByRole("link", { name, exact: true }).click();
      await page.waitForURL(/\/check#samples$/);
      await expect(page.getByRole("heading", { name: "No documents to hand? Try a sample" })).toBeVisible();
      await expect.poll(() => inViewport(page, "#samples"), `${name}: the samples are scrolled into view`).toBe(true);
    }
  });

  test("the header's 'Check documents' link opens the upload page from anywhere", async ({ page }) => {
    await page.goto("/privacy");
    await page.getByRole("banner").getByRole("link", { name: "Check documents" }).click();
    await page.waitForURL(/\/check$/);
  });

  test("every tab stop shows a visible focus outline", async ({ page }) => {
    await page.goto("/");
    const missing: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        return {
          tag: el.tagName,
          label: (el.textContent || "").trim().slice(0, 40),
          outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0,
        };
      });
      if (stop.tag !== "BODY" && !stop.outline) missing.push(`${stop.tag} "${stop.label}"`);
    }
    expect(missing).toEqual([]);
  });
});

test.describe("on a phone", () => {
  test.use(phone);

  test("the landing page and the upload page fit without scrolling sideways", async ({ page }) => {
    for (const path of ["/", "/check"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    }
  });
});

test.describe("motion", () => {
  test("with reduced motion on, the landing page animates nothing", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    await context.addInitScript(motionRecorder);
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForTimeout(2_000); // the example findings would appear over about 2 seconds
    await page.mouse.wheel(0, 3000);
    await page.waitForTimeout(500);
    const events = await takeMotionEvents(page);
    expect(events, JSON.stringify(events, null, 1)).toEqual([]);
    // Everything is shown at once, fully visible.
    const opacity = await page.locator(".landing-chip").last().evaluate((el) => getComputedStyle(el).opacity);
    expect(opacity).toBe("1");
    await context.close();
  });

  test("with motion allowed, the example report animates (so the recorder above can see it)", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "no-preference" });
    await context.addInitScript(motionRecorder);
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForTimeout(1_000);
    const names = (await takeMotionEvents(page)).map((e) => e.what);
    expect(names).toContain("landing-float");
    await context.close();
  });
});

test.describe("upload page wording", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("neutral wording, a payment field with its hint, and a link that jumps to the samples", async ({ page }) => {
    await page.goto("/check");
    const payment = visible(page, page.getByLabel("Monthly payment they're applying for"));
    await expect(payment).toHaveAccessibleDescription("e.g. rent, a mortgage or a loan repayment");
    await expect(visible(page, page.getByLabel(/^I have this person's permission to check these documents/))).toBeVisible();
    expect(await page.locator("main").innerText()).not.toMatch(TENANCY);
    // The only questions on the page: the payment, the documents and consent.
    await expect(page.locator("main input:not([type=file]):visible")).toHaveCount(2);

    const link = page.getByRole("link", { name: "No documents to hand? Try a sample" });
    const linkBox = await link.boundingBox();
    expect(linkBox!.y, "the link sits near the top, above the form").toBeLessThan(400);
    await link.click();
    await expect(page).toHaveURL(/\/check#samples$/);
    await expect.poll(() => inViewport(page, "#samples")).toBe(true);
  });

  test("a sample's report uses neutral wording too", async ({ page }) => {
    await page.goto("/check");
    await page.getByRole("button", { name: "Run this sample: An edited bank statement" }).click();
    await page.waitForURL(/\/check\/[A-Za-z0-9_-]{43}$/);
    await page.getByRole("link", { name: "View report" }).click({ timeout: 90_000 });
    await page.waitForURL(/\/report\//);
    await visible(page, page.locator("[data-sample-notice]")).waitFor();
    await expect(visible(page, page.locator("[data-sample-notice]"))).toContainText("the applicant, their employer");
    await expect(visible(page, page.getByText(/The monthly payment of £1,100/))).toBeVisible();
    await expect(visible(page, page.getByRole("heading", { name: "Suggested next steps" }))).toBeVisible();
    // The affordability rule of thumb names who uses it, on purpose; nothing else may assume a tenancy.
    const rule = "Many lenders and landlords look for 40% or less.";
    const text = await page.locator("main").innerText();
    expect(text).toContain(rule);
    expect(text.replace(rule, "")).not.toMatch(TENANCY);
  });
});
