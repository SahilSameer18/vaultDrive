import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const captures = fileURLToPath(new URL("../../docs/design/phase-6/", import.meta.url));

test.beforeEach(async ({ page, context }) => {
  await context.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "text/javascript", body: "window.google={accounts:{id:{initialize(){},renderButton(){},cancel(){}}}};" }));
  await context.route("**/api/v1/**", route => route.fulfill({ status: 401, contentType: "application/json", body: '{"message":"Signed out"}' }));
  await page.addInitScript(() => {
    window.motionStarts = [];
    document.addEventListener("animationstart", event => window.motionStarts.push(event.animationName), true);
    const animate = Element.prototype.animate;
    window.routeEntrances = [];
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (options?.id === "vd-route-enter") window.routeEntrances.push({ path: location.pathname, duration: options.duration });
      return animation;
    };
  });
});
test.beforeAll(async () => { await mkdir(captures, { recursive: true }); });

test("public entrance choreography and pointer navigation are visible and bounded", async ({ page }, info) => {
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => window.motionStarts.filter(name => name === "vd-headline-enter").length)).toBe(3);
  const delays = await page.locator(".lp-hero-line > span").evaluateAll(lines => lines.map(line => getComputedStyle(line).animationDelay));
  expect(delays).toEqual(["0s", "0.07s", "0.14s"]);
  expect(await page.evaluate(() => window.routeEntrances.length)).toBe(0);
  await page.screenshot({ path: `${captures}/${info.project.name}-hero.png` });
  await page.getByRole("link", { name: "Explore the workspace", exact: true }).click();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("smooth");
  await expect.poll(() => page.locator("#workspace").evaluate(element => Math.abs(element.getBoundingClientRect().top - 110))).toBeLessThan(5);
  if (await page.locator(".lp-desktop-nav").isVisible()) {
    await expect(page.locator(".lp-desktop-nav a[aria-current='location']")).toContainText("Your workspace");
    await page.locator(".lp-desktop-nav").getByRole("link", { name: "Sharing", exact: true }).click();
    await expect.poll(() => page.locator("#sharing").evaluate(element => Math.abs(element.getBoundingClientRect().top - 110))).toBeLessThan(5);
    await expect(page.locator(".lp-nav-indicator")).toHaveCount(1);
  }
  await page.getByRole("button", { name: "Public link", exact: true }).click();
  await expect(page.locator(".lp-segment")).toHaveAttribute("data-mode", "link");
  await page.getByRole("button", { name: "Share with account", exact: true }).click();
  await expect(page.locator(".lp-segment")).toHaveAttribute("data-mode", "account");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.getByRole("link", { name: "Create your vault", exact: true }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect.poll(() => page.evaluate(() => window.routeEntrances.length)).toBe(1);
  expect(await page.evaluate(() => window.routeEntrances[0])).toEqual({ path: "/register", duration: 180 });
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => window.motionStarts.filter(name => name === "lp-hero-arrive").length)).toBe(1);
  await page.screenshot({ path: `${captures}/${info.project.name}-landing.png`, animations: "disabled" });
});

test("keyboard routes and reduced motion remain immediate and interruptions settle", async ({ page }) => {
  await page.goto("/");
  const create = page.getByRole("link", { name: "Create your vault", exact: true });
  await create.focus(); await create.press("Enter");
  await expect(page).toHaveURL(/\/register$/);
  expect(await page.evaluate(() => window.routeEntrances.length)).toBe(0);
  await expect(page.locator("#auth-form-content")).toBeFocused();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => page.evaluate(() => window.routeEntrances.length)).toBe(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(animation => animation.id === "vd-route-enter" && animation.playState === "running").length)).toBe(0);
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  expect(await page.evaluate(() => window.routeEntrances.length)).toBe(1);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
  await expect(page.locator(".lp-hero-art img")).toHaveCSS("animation-name", "none");
  for (const width of [1024, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
