import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const captures = fileURLToPath(new URL("../../docs/design/phase-5-landing/", import.meta.url));

async function stubSession(context, signedIn = false) {
  await context.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "text/javascript", body: "window.google={accounts:{id:{initialize(){},renderButton(){},cancel(){}}}};" }));
  await context.route("**/api/v1/**", route => route.fulfill({
    status: signedIn && route.request().url().endsWith("/auth/me") ? 200 : 401,
    headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:5175", "Access-Control-Allow-Credentials": "true" },
    contentType: "application/json", body: JSON.stringify(signedIn ? { data: { user: { id: "sample-session", username: "aanya", email: "aanya@example.com" } } } : { message: "Signed out" }),
  }));
}

async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("landing sample interactions, disclosures and responsive composition", async ({ page, context }, info) => {
  await stubSession(context);
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  const mutations = []; page.on("request", request => { if (/api\/v1\/(files|folders|shares)/.test(request.url()) && request.method() !== "GET") mutations.push(request.url()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your files,thoughtfullyorganized.");
  await expect(page.getByRole("link", { name: "Create your vault", exact: true })).toHaveAttribute("href", "/register");
  await page.locator(".lp-hero-art img").evaluate(image => image.decode());
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.locator(".lp-hero-art img").evaluate(image => new DOMMatrix(getComputedStyle(image).transform).m42)).toBe(0);
  await page.screenshot({ path: `${captures}/${info.project.name}-hero.png` });
  await page.getByRole("link", { name: "Explore the workspace" }).click();
  await expect(page).toHaveURL(/#workspace$/);
  await page.getByRole("button", { name: /Work projects/ }).click();
  await expect(page.getByRole("table", { name: "Sample files" }).locator("tbody tr")).toHaveCount(2);
  await page.getByRole("button", { name: "Show all files" }).click();
  await expect(page.getByRole("table", { name: "Sample files" }).locator("tbody tr")).toHaveCount(4);
  await page.getByRole("button", { name: /^VaultDrive architecture\.pdf/ }).click();
  await expect(page.getByRole("complementary", { name: "Sample file details" }).getByRole("heading")).toHaveText("VaultDrive architecture.pdf");
  await page.getByRole("button", { name: "Try upload", exact: true }).click();
  await expect(page.locator(".lp-demo-status")).toContainText("does not upload or save");
  await page.getByRole("button", { name: "Try sharing", exact: true }).click();
  await expect(page.locator(".lp-demo-status")).toContainText("grants no real access");
  await page.getByRole("button", { name: "Public link", exact: true }).click();
  await expect(page.locator(".lp-share-explanation")).toContainText("without signing in");
  await page.getByRole("button", { name: "Share with account", exact: true }).click();
  await page.getByRole("button", { name: "Try restore", exact: true }).click();
  await expect(page.locator(".lp-recovery-file")).toContainText("Sample restored to My files");
  await page.getByRole("button", { name: "Reset example" }).click();
  await page.getByText("Does the recipient need an account?", { exact: true }).click();
  await expect(page.locator(".lp-faq details").nth(1)).toHaveAttribute("open", "");
  await expect(page.locator(".lp-faq details").first()).not.toHaveAttribute("open", "");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).include(".lp-page").analyze()).violations).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${captures}/${info.project.name}-full.png`, fullPage: true });
  expect(errors).toEqual([]); expect(mutations).toEqual([]);
});

test("anchors, menu, reduced motion and missing artwork remain usable", async ({ page, context }) => {
  await stubSession(context);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.route("**/images/landing/**", route => route.abort());
  await page.goto("/#sharing");
  await expect(page.locator(".lp-hero-art--failed")).toBeAttached();
  await expect.poll(() => page.locator("#sharing").evaluate(element => Math.round(element.getBoundingClientRect().top))).toBeGreaterThanOrEqual(80);
  await expect(page.getByRole("button", { name: "Public link", exact: true })).toBeVisible();
  if (await page.locator(".lp-mobile-menu").isVisible()) {
    await page.locator(".lp-mobile-menu summary").click();
    await page.locator(".lp-mobile-menu summary").press("Escape");
    await expect(page.locator(".lp-mobile-menu")).not.toHaveAttribute("open", "");
    await expect(page.locator(".lp-mobile-menu summary")).toBeFocused();
    await page.locator(".lp-mobile-menu summary").click();
    await page.getByRole("navigation", { name: "Mobile page sections" }).getByRole("link", { name: "FAQ", exact: true }).click();
    await expect(page).toHaveURL(/#faq$/);
    await expect(page.locator(".lp-mobile-menu")).not.toHaveAttribute("open", "");
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Create your vault", exact: true })).toBeVisible();
  await noOverflow(page);
});

test("signed-in visitors keep workspace access without redirecting", async ({ page, context }) => {
  await stubSession(context, true);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open my files", exact: true })).toHaveCount(3);
  for (const link of await page.getByRole("link", { name: "Open my files", exact: true }).all()) await expect(link).toHaveAttribute("href", "/dashboard");
  await expect(page.getByRole("link", { name: "Create account", exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("hero entrance does not replay when authentication remounts the page", async ({ page, context }) => {
  await stubSession(context, true);
  let releaseSession;
  const sessionGate = new Promise(resolve => { releaseSession = resolve; });
  await context.route("**/api/v1/auth/me", async route => {
    await sessionGate;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { user: { id: "resolved-session", username: "aanya", email: "aanya@example.com" } } }) });
  });
  await page.addInitScript(() => {
    window.heroEntranceCount = 0;
    document.addEventListener("animationstart", event => {
      if (event.animationName === "lp-hero-arrive") window.heroEntranceCount++;
    }, true);
  });
  try {
    await page.goto("/");
    await expect.poll(() => page.evaluate(() => window.heroEntranceCount)).toBe(1);
    await page.evaluate(() => { window.originalHero = document.querySelector(".lp-hero-art img"); });
    releaseSession();
    await expect(page.getByRole("link", { name: "Open my files", exact: true })).toHaveCount(3);
    await expect.poll(() => page.evaluate(() => document.querySelector(".lp-hero-art img") !== window.originalHero)).toBe(true);
    await page.locator(".lp-hero-art img").evaluate(image => image.decode());
    expect(await page.locator(".lp-hero-art img").evaluate(image => getComputedStyle(image).animationName)).toBe("none");
    expect(await page.evaluate(() => window.heroEntranceCount)).toBe(1);
  } finally { releaseSession(); }
});

test.beforeAll(async () => { await mkdir(captures, { recursive: true }); });
