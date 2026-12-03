import { type Browser, type Page, expect, test } from "@playwright/test";
import { resetLimits, visible } from "./helpers";

/**
 * The site header picks its buttons on the server (src/app/@actions), so every page's first HTML
 * already has the right ones: correct with JavaScript off, and never a flash of the wrong ones while
 * JavaScript is slow. Also: the logo mark on every page, and the evidence close-up fitting at 1280px.
 */

type Expect = "site" | "beta" | "evidence";
const BUTTONS: Record<Expect, { shown: string[]; never: string[] }> = {
  site: { shown: ["Check documents"], never: ["Back to your report"] },
  beta: { shown: ["Free beta"], never: ["Check documents", "Back to your report"] },
  evidence: { shown: ["Back to your report"], never: ["Check documents", "Free beta"] },
};

test.use({ viewport: { width: 1280, height: 900 } });

/** Runs the "An edited bank statement" sample; returns the check, report and first evidence paths. */
async function samplePaths(page: Page): Promise<{ check: string; report: string; evidence: string }> {
  resetLimits();
  await page.goto("/check");
  await page.getByRole("button", { name: "Run this sample: An edited bank statement" }).click();
  await page.waitForURL(/\/check\/[A-Za-z0-9_-]{43}$/);
  const check = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "View report" }).click({ timeout: 90_000 });
  await page.waitForURL(/\/report\/[A-Za-z0-9_-]{43}$/);
  const report = new URL(page.url()).pathname;
  await page.getByRole("link", { name: /Show me (on the document|the evidence)/ }).first().click();
  await page.waitForURL(/\/evidence\//);
  return { check, report, evidence: new URL(page.url()).pathname };
}

async function pagesToCheck(browser: Browser): Promise<[string, Expect][]> {
  const context = await browser.newContext();
  const paths = await samplePaths(await context.newPage());
  await context.close();
  return [
    ["/", "site"],
    ["/privacy", "site"],
    ["/check", "beta"],
    [paths.check, "beta"],
    [paths.report, "beta"],
    [paths.evidence, "evidence"],
  ];
}

test("with JavaScript off, every page's header has the right buttons and the logo", async ({ browser }) => {
  const pages = await pagesToCheck(browser);
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  for (const [path, variant] of pages) {
    await page.goto(path);
    const header = page.getByRole("banner");
    for (const name of BUTTONS[variant].shown) await expect(header, `${path}: shows ${name}`).toContainText(name);
    for (const name of BUTTONS[variant].never) await expect(header, `${path}: no ${name}`).not.toContainText(name);
    // The teal logo mark sits in the home link, beside the name.
    const home = header.getByRole("link", { name: "Tallied" });
    await expect(home.locator("svg rect.fill-accent")).toHaveCount(1);
  }
  // Without JavaScript, the evidence page's back link still reaches the report.
  const evidence = pages.find(([, v]) => v === "evidence")![0];
  const report = pages.find(([p]) => /^\/report\/[^/]+$/.test(p))![0];
  await page.goto(evidence);
  await page.getByRole("link", { name: "Back to your report" }).click();
  await page.waitForURL((url) => url.pathname === report);
  await context.close();
});

test("with JavaScript slowed down, no page ever shows the wrong header buttons", async ({ browser }) => {
  const pages = await pagesToCheck(browser);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Record the header's text on every change from the very first parse, before any script runs.
  await context.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __headerSeen: string[] }).__headerSeen = seen;
    const note = () => {
      const header = document.querySelector("header");
      if (header) seen.push(header.textContent ?? "");
    };
    new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // Every script arrives 1.5 seconds late.
  await context.route("**/*.js", async (route) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await route.continue();
  });
  const page = await context.newPage();
  for (const [path, variant] of pages) {
    await page.goto(path, { waitUntil: "commit" });
    await page.waitForSelector("header", { state: "attached" });
    for (const name of BUTTONS[variant].shown) await expect(page.getByRole("banner")).toContainText(name);
    await page.waitForLoadState("load");
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => (window as unknown as { __headerSeen: string[] }).__headerSeen);
    expect(seen.length, `${path}: the header was observed`).toBeGreaterThan(0);
    for (const text of seen) {
      for (const name of BUTTONS[variant].never) expect(text, `${path}: never shows ${name}`).not.toContain(name);
    }
  }
  await context.close();
});

test("client-side navigation switches the header buttons", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Check documents free" }).first().click();
  await page.waitForURL(/\/check$/);
  // Next.js keeps the previous page's header buttons mounted but hidden (display: none), so check
  // what's visible and in the accessibility tree, not the raw text.
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Check documents" })).toHaveCount(0);
  await expect(visible(page, banner.getByText("Free beta"))).toHaveCount(1);
  await page.getByRole("link", { name: "Privacy" }).click();
  await page.waitForURL(/\/privacy$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Check documents" })).toBeVisible();
});

test("the evidence close-up fits at 1280px, and may scroll only inside its card at 390px", async ({ browser }) => {
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await samplePaths(page);
    const closeUp = visible(page, page.locator("[data-section=finding] figure").first());
    await closeUp.locator("[data-highlight=primary]").waitFor();
    const scroller = closeUp.locator("figcaption + div");
    const { scrollWidth, clientWidth } = await scroller.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    // Exactly three whole rows: the dashed box (line before) and the solid box (flagged line) are one
    // row apart, the window is three rows tall, and the flagged row sits in the middle.
    const geo = await closeUp.evaluate((fig) => {
      const win = fig.querySelector("figcaption + div > div")!.getBoundingClientRect();
      const flagged = fig.querySelector("[data-highlight=primary]")!.getBoundingClientRect();
      const before = fig.querySelector("[data-highlight=before]")!.getBoundingClientRect();
      return { winTop: win.top, winH: win.height, row: flagged.top - before.top, mid: flagged.top + flagged.height / 2 };
    });
    expect(geo.row, `${viewport.width}px: one row apart`).toBeGreaterThan(4);
    expect(Math.abs(geo.winH - 3 * geo.row), `${viewport.width}px: window is three rows tall`).toBeLessThan(2);
    expect(Math.abs(geo.mid - (geo.winTop + 1.5 * geo.row)), `${viewport.width}px: flagged row in the middle`).toBeLessThan(2);
    if (viewport.width === 1280) {
      expect(scrollWidth, "no sideways scrolling at 1280px").toBeLessThanOrEqual(clientWidth);
      await expect(closeUp.getByText("Swipe or scroll sideways")).toHaveCount(0);
    }
    // The page itself never scrolls sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await context.close();
  }
});
