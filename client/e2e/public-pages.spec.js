import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const captures = fileURLToPath(new URL("../../docs/design/phase-5-public/", import.meta.url));
const headers = { "Access-Control-Allow-Origin": "http://127.0.0.1:5175", "Access-Control-Allow-Credentials": "true" };
const file = { id: "shared-example", name: "Project notes.txt", mimeType: "text/plain", size: 4800, createdAt: "2026-12-02T12:00:00Z", user: { username: "aanya_shah" } };
const content = "Project notes\n\nA clear home for your work.\n<script>window.previewXss=true</script>";
const metadata = (overrides = {}, token = "example") => ({ data: { file: { ...file, ...overrides }, contentUrl: `/api/v1/files/share/${token}/content?access=fixture` } });
const json = (route, body, status = 200) => route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(body) });

test.beforeAll(async () => { await mkdir(captures, { recursive: true }); });
test.beforeEach(async ({ context }) => {
  await context.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "text/javascript", body: "window.google={accounts:{id:{initialize(){},renderButton(){},cancel(){}}}};" }));
  await context.route("**/api/v1/**", route => json(route, { message: "Signed out" }, 401));
});
async function noOverflow(page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }

test("legal documents retain readable content, native anchors and clear 404 exits", async ({ page }, info) => {
  for (const [path, title, anchor] of [["terms", "Terms of Service", "ownership"], ["privacy", "Privacy Policy", "rights"]]) {
    await page.goto(`/${path}#${anchor}`);
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.locator(`#${anchor}`)).toBeFocused();
    await expect(page.getByText("Last updated: December 2026", { exact: true })).toBeVisible();
    if (await page.locator(".vd-legal__mobile-contents").isVisible()) {
      await page.locator(".vd-legal__mobile-contents summary").click();
      await page.locator(".vd-legal__mobile-contents nav a").first().click();
    } else await page.locator(".vd-legal__contents nav a").first().click();
    await expect(page).toHaveURL(path === "terms" ? /#acceptance$/ : /#principle$/);
    await noOverflow(page);
    expect((await new AxeBuilder({ page }).include(".vd-public").analyze()).violations).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${captures}/${path}-${info.project.name}.png`, fullPage: true });
  }
  await page.goto("/does-not-exist");
  await expect(page.getByRole("heading", { name: "Page not found.", exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Back to home", exact: true })).toHaveAttribute("href", "/");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).include(".vd-public").analyze()).violations).toEqual([]);
  await page.screenshot({ path: `${captures}/404-${info.project.name}.png`, fullPage: true });
});

test("public text previews, full view and downloads require no account", async ({ page, context }, info) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await context.route("**/api/v1/files/share/example", route => json(route, metadata()));
  await context.route("**/api/v1/files/share/example/content?*", route => route.fulfill({ status: 200, headers: { ...headers, ...(new URL(route.request().url()).searchParams.get("action") === "download" ? { "Content-Disposition": 'attachment; filename="Project notes.txt"' } : {}) }, contentType: "text/plain", body: route.request().method() === "HEAD" ? "" : content }));
  await page.goto("/share/example");
  await expect(page.getByRole("heading", { level: 1, name: file.name })).toBeVisible();
  await expect(page.locator(".vd-public-preview pre")).toContainText("<script>");
  expect(await page.evaluate(() => window.previewXss)).toBeUndefined();
  await page.getByRole("button", { name: "Full preview", exact: true }).click();
  const preview = page.getByRole("dialog", { name: `Preview: ${file.name}`, exact: true });
  await expect(preview).toContainText("A clear home");
  await preview.press("Escape");
  await expect(page.getByRole("button", { name: "Full preview", exact: true })).toBeFocused();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toBe(file.name);
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).include(".vd-public").analyze()).violations).toEqual([]);
  await page.screenshot({ path: `${captures}/share-${info.project.name}.png`, fullPage: true });
  expect(errors).toEqual([]);
});

test("share loading, service retry, revoked access and unsupported formats stay distinct", async ({ page, context }) => {
  let state = "loading", release;
  const gate = new Promise(resolve => { release = resolve; });
  await context.route("**/api/v1/files/share/example", async route => {
    if (state === "loading") { await gate; return json(route, { message: "Service unavailable" }, 503); }
    return state === "revoked" ? json(route, { message: "Removed" }, 404) : json(route, metadata());
  });
  await context.route("**/api/v1/files/share/example/content?*", route => state === "revoked" ? json(route, { message: "Access changed" }, 401) : route.fulfill({ headers, contentType: "text/plain", body: content }));
  try {
    await page.goto("/share/example");
    await expect(page.getByRole("heading", { name: "Opening your shared file", exact: true })).toBeVisible();
    release();
    await expect(page.getByRole("heading", { name: "We couldn't load this file", exact: true })).toBeVisible();
    state = "ready"; await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(page.locator(".vd-public-preview pre")).toContainText("Project notes");
    state = "revoked"; await page.getByRole("button", { name: "Download", exact: true }).click();
    await expect(page.getByRole("heading", { name: "This link is unavailable", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: file.name })).toHaveCount(0);
  } finally { release(); }
  await context.route("**/api/v1/files/share/office", route => json(route, metadata({ name: `${"Project-proposal-final-revision-".repeat(5)}.zip`, mimeType: "application/zip" }, "office")));
  await page.goto("/share/office");
  await expect(page.getByRole("heading", { name: "Open this file on your device", exact: true })).toBeVisible();
  await expect(page.locator(".vd-public-preview iframe")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await noOverflow(page);
});

test("images load safely and failing PDF delivery offers a retry and download", async ({ page, context }) => {
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=", "base64");
  await context.route("**/api/v1/files/share/picture", route => json(route, metadata({ name: "Coast.png", mimeType: "image/png" }, "picture")));
  await context.route("**/api/v1/files/share/picture/content?*", route => route.fulfill({ headers, contentType: "image/png", body: pixel }));
  await page.goto("/share/picture");
  await expect(page.locator(".vd-public-preview")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("img", { name: "Coast.png", exact: true })).toBeVisible();
  await context.route("**/api/v1/files/share/document", route => json(route, metadata({ name: "Proposal.pdf", mimeType: "application/pdf" }, "document")));
  await context.route("**/api/v1/files/share/document/content?*", route => json(route, { message: "File delivery is unavailable. Please retry later." }, 503));
  await page.goto("/share/document");
  await expect(page.getByRole("heading", { name: "Preview unavailable", exact: true })).toBeVisible();
  await expect(page.locator(".vd-public-preview iframe")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry preview", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await expect(page.locator(".vd-public-share__download-error")).toContainText("File delivery is unavailable");
});
