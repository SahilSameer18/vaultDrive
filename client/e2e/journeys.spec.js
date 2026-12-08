import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const api = "http://localhost:3001/api/v1";
const origin = { Origin: "http://localhost:4173" };
const password = "fixture-password-123";
let counter = 0;

async function providers(context) {
  await context.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: "window.google={accounts:{id:{initialize(){},renderButton(){},cancel(){}}}};" }));
  await context.route("https://api.cloudinary.com/**", async (route) => {
    const request = route.request();
    const form = await new Response(request.postDataBuffer(), { headers: { "Content-Type": request.headers()["content-type"] } }).formData();
    const file = form.get("file");
    const response = await context.request.post("http://localhost:3001/__fixture/assets", { headers: origin, data: {
      publicId: `${form.get("folder")}/${form.get("public_id")}`, content: Buffer.from(await file.arrayBuffer()).toString("base64"), encoding: "base64",
      resourceType: file.type.startsWith("image/") ? "image" : "raw", format: file.type === "image/png" ? "png" : undefined, deliveryType: form.get("type"),
    } });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(await response.json()) });
  });
  // The fixture stores avatar identity; its remote picture is replaced with a local test pixel.
  await context.route("https://res.cloudinary.com/**", route => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=", "base64") }));
}

test.beforeEach(async ({ context }, info) => {
  // Isolate real rate-limit buckets; production limiters remain enabled.
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `198.18.${info.project.name === "mobile" ? 2 : 1}.${++counter}` });
  await providers(context);
});

async function register(page, info) {
  const name = `user_${info.project.name}_${Date.now()}`;
  await page.goto("/register");
  await page.locator("#register-username").fill(name);
  await page.locator("#register-email").fill(`${name}@example.test`);
  await page.locator("#register-password").fill(password);
  await page.locator("#register-submit").click();
  await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
  return { name, email: `${name}@example.test` };
}

test("auth pages register and sign in against the real isolated API", async ({ page, context }, info) => {
  const owner = await register(page, info);
  const logout = await context.request.post(`${api}/auth/logout`, { headers: origin });
  expect(logout.ok()).toBe(true);
  await page.goto(`/register?email=${encodeURIComponent(owner.email)}`);
  await expect(page.locator("#register-email")).toHaveValue(owner.email);
  await page.locator("#register-username").fill(owner.name);
  await page.locator("#register-password").fill(password);
  await page.locator("#register-submit").click();
  await expect(page.locator("#register-email-error")).toContainText("already exists");
  await page.getByRole("paragraph").filter({ hasText: "Already have an account?" }).getByRole("link", { name: "Sign in", exact: true }).click();
  await page.locator("#login-identifier").fill(owner.email);
  await page.locator("#login-password").fill("incorrect-password");
  await page.locator("#login-submit").click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await page.locator("#login-password").fill(password);
  await page.locator("#login-submit").click();
  await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
});

test("a late signed-out refresh cannot send a successful login back to the login page", async ({ page, context }, info) => {
  const owner = await register(page, info);
  expect((await context.request.post(`${api}/auth/logout`, { headers: origin })).ok()).toBe(true);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let started;
  const refreshStarted = new Promise(resolve => { started = resolve; });
  await context.route("**/api/v1/auth/refresh", async route => {
    started(); await gate;
    await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ message: "Old session expired" }) });
  });
  try {
    await page.goto("/login");
    await refreshStarted;
    await page.locator("#login-identifier").fill(owner.email);
    await page.locator("#login-password").fill(password);
    await page.locator("#login-submit").click();
    await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
    const failedRefresh = page.waitForResponse(response => response.url().endsWith("/auth/refresh"));
    release();
    await (await failedRefresh).finished();
    // Allow the interceptor and the resulting React render to process the response.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
    expect((await context.request.get(`${api}/auth/me`)).status()).toBe(200);
  } finally { release(); }
});

test("public share opens, downloads and revokes through the real isolated API", async ({ page, context }, info) => {
  await register(page, info);
  await upload(page, "public-phase5.txt");
  await expect.poll(async () => (await getFile(context, "public-phase5.txt"))?.name).toBe("public-phase5.txt");
  const file = await getFile(context, "public-phase5.txt");
  const shared = await context.request.post(`${api}/files/${file.id}/share-link`, { headers: origin });
  expect(shared.ok()).toBe(true);
  const { shareUrl, shareToken } = (await shared.json()).data;
  const recipient = await context.browser().newContext();
  try {
    await providers(recipient);
    const publicPage = await recipient.newPage();
    await publicPage.goto(shareUrl);
    await expect(publicPage.locator(".vd-public-preview pre")).toContainText("private fixture content");
    expect((await recipient.request.get(`${api}/auth/me`)).status()).toBe(401);
    const downloaded = publicPage.waitForEvent("download");
    await publicPage.getByRole("button", { name: "Download", exact: true }).click();
    expect((await downloaded).suggestedFilename()).toBe("public-phase5.txt");
    expect((await context.request.delete(`${api}/files/${file.id}/share-link`, { headers: origin })).ok()).toBe(true);
    expect((await recipient.request.get(`${api}/files/share/${shareToken}`)).status()).toBe(404);
    await publicPage.getByRole("button", { name: "Download", exact: true }).click();
    await expect(publicPage.getByRole("heading", { name: "This link is unavailable", exact: true })).toBeVisible();
  } finally { await recipient.close(); }
});
async function navigate(page, path, label, info) {
  if (info.project.name === "mobile") await page.getByRole("button", { name: "Toggle Navigation Menu" }).click();
  await page.locator(`.vd-sidebar a[href="${path}"]`).first().click();
  await expect(page.getByRole("heading", { name: label, exact: true }).first()).toBeVisible();
  if (info.project.name === "mobile") await expect(page.getByRole("dialog", { name: "Navigation", exact: true })).toHaveCount(0);
}

test("navigation motion keeps active state, dialogs and keyboard access stable", async ({ page }, info) => {
  await register(page, info);
  await navigate(page, "/favourites", "Favourites", info);
  if (info.project.name === "mobile") await expect(page.getByRole("dialog", { name: "Navigation", exact: true })).toHaveCount(0);
  if (info.project.name === "desktop") {
    await expect(page.locator(".vd-nav-link__indicator")).toHaveCount(1);
    await expect(page.locator(".vd-nav-link__indicator").locator("..")).toHaveAttribute("href", "/favourites");
    await page.locator('.vd-sidebar a[href="/recent"]').click();
    await page.locator('.vd-sidebar a[href="/trash"]').click();
    await expect(page.getByRole("heading", { name: "Trash", exact: true })).toBeVisible();
    await expect(page.locator(".vd-nav-link__indicator")).toHaveCount(1);
    await expect(page.locator(".vd-nav-link__indicator").locator("..")).toHaveAttribute("href", "/trash");
    await page.locator('.vd-sidebar a[href="/storage"]').focus();
    await page.locator('.vd-sidebar a[href="/storage"]').press("Enter");
    await expect(page.getByRole("heading", { name: "Storage", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.motionInput)).toBe("keyboard");
  }
  await navigate(page, "/dashboard", "My files", info);
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create folder", exact: true });
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0); expect(bounds.y).toBeGreaterThanOrEqual(0);
  await dialog.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New folder", exact: true })).toBeFocused();
});
async function upload(page, name = "journey.txt") {
  await page.getByRole("button", { name: "Upload files", exact: true }).first().click();
  const chooser = page.getByRole("dialog", { name: "Upload files", exact: true });
  await chooser.locator('input[type="file"]').setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from("private fixture content") });
  await chooser.getByRole("button", { name: "Start upload", exact: true }).click();
  await expect(chooser).toBeHidden();
}

test("custom dropdowns support keyboard selection, dismissal and narrow screens", async ({ page }, info) => {
  await register(page, info);
  const type = page.getByRole("combobox", { name: "Filter files by type", exact: true });
  await type.focus();
  await type.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  await type.press("p");
  await type.press("Enter");
  await expect(type).toContainText("PDFs");
  await expect(type).toBeFocused();
  await type.click();
  await expect(page.getByRole("option", { name: "PDFs", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".vd-select-popup")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: `../docs/design/phase-6/dropdown-${info.project.name}.png` });
  const violations = await new AxeBuilder({ page }).include(".vd-select-popup").analyze();
  expect(violations.violations).toEqual([]);
  await type.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(type).toBeFocused();
  await type.press("End");
  await type.press("Enter");
  await expect(type).toContainText("Other files");
  await type.press("Home");
  await type.press("Enter");
  await expect(type).toContainText("Any");
  await type.click();
  await page.getByRole("heading", { name: "My files", exact: true }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  await type.click();
  const bounds = await page.locator(".vd-select-popup").boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await type.press("Tab");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await noOverflow(page);
});
async function minimize(page) {
  const button = page.getByRole("button", { name: "Minimize uploads", exact: true });
  if (await button.isVisible()) await button.click();
  await expect(page.getByRole("dialog", { name: "Uploads", exact: true })).toHaveCount(0);
}
async function getFile(context, name) {
  const response = await context.request.get(`${api}/files?search=${encodeURIComponent(name)}`);
  expect(response.ok()).toBe(true);
  return (await response.json()).data.files[0];
}
async function fileMenu(page, name, action) {
  await page.getByRole("button", { name: `Options for ${name}`, exact: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}
async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator("#vault-main").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}

test("files, persistent uploads, favourites, filters, preview, public sharing and Trash", async ({ page, context }, info) => {
  await register(page, info);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await context.route("https://api.cloudinary.com/**", async route => { await gate; await route.fallback(); });
  await upload(page);
  await minimize(page);
  await navigate(page, "/storage", "Storage", info);
  await expect(page.getByRole("button", { name: /Uploads/ }).filter({ hasText: /unfinished/ }).first()).toBeVisible();
  release();
  await expect.poll(async () => (await getFile(context, "journey.txt"))?.name).toBe("journey.txt");
  await navigate(page, "/dashboard", "My files", info);
  const row = page.getByRole("group", { name: "journey.txt", exact: true });
  await row.getByRole("button", { name: "Add journey.txt to favourites", exact: true }).click();
  await expect(row.getByRole("button", { name: "Remove journey.txt from favourites", exact: true })).toHaveAttribute("aria-pressed", "true");
  await navigate(page, "/favourites", "Favourites", info);
  await expect(row).toBeVisible();
  await page.getByRole("combobox", { name: "Filter files by type", exact: true }).click();
  await page.getByRole("option", { name: "PDFs", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No files found", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(row).toBeVisible();
  await row.press("Enter");
  const preview = page.getByRole("dialog", { name: "Preview: journey.txt", exact: true });
  await expect(preview).toContainText("private fixture content");
  const download = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("journey.txt");
  await preview.press("Escape");
  await fileMenu(page, "journey.txt", "Share");
  const share = page.getByRole("dialog", { name: "Share file", exact: true });
  await share.getByRole("button", { name: "Create link", exact: true }).click();
  await page.screenshot({ path: info.outputPath("share-dialog.png"), fullPage: true });
  const publicUrl = await share.getByRole("textbox", { name: "Public share link", exact: true }).inputValue();
  const publicContext = await context.browser().newContext();
  await providers(publicContext);
  const publicPage = await publicContext.newPage();
  await publicPage.goto(publicUrl);
  await expect(publicPage.getByRole("heading", { name: "journey.txt", exact: true })).toBeVisible();
  const file = await getFile(context, "journey.txt");
  expect((await publicContext.request.get(`${api}/files/${file.id}`)).status()).toBe(401);
  await share.getByRole("button", { name: "Remove link", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove public link?", exact: true }).getByRole("button", { name: "Remove link", exact: true }).click();
  await expect.poll(async () => (await publicContext.request.get(`${api}/files/share/${publicUrl.split("/").pop()}`)).status()).toBe(404);
  await publicContext.close();
  await expect(page.getByRole("dialog", { name: "Remove public link?", exact: true })).toHaveCount(0);
  await share.press("Escape");
  await expect(share).toHaveCount(0);
  await fileMenu(page, "journey.txt", "Move to Trash");
  await page.getByRole("dialog").getByRole("button", { name: "Move to Trash", exact: true }).click();
  await navigate(page, "/trash", "Trash", info);
  await page.screenshot({ path: info.outputPath("trash-populated.png"), fullPage: true });
  await page.locator(".vd-trash-row").filter({ hasText: "journey.txt" }).getByRole("button", { name: "Restore", exact: true }).click();
  await expect.poll(async () => (await getFile(context, "journey.txt"))?.isFavourite).toBe(true);
  // Inject a one-off provider cleanup failure into the disposable fixture only.
  const reservation = (await (await context.request.post(`${api}/files/sign-upload`, { headers: origin, data: { filename: "cleanup.txt", mimeType: "text/plain", size: 7 } })).json()).data;
  const asset = (await (await context.request.post("http://localhost:3001/__fixture/assets", { headers: origin, data: { publicId: `${reservation.folder}/${reservation.publicId}`, content: "cleanup", failDeleteOnce: true } })).json());
  const confirmed = await context.request.post(`${api}/files/confirm-upload`, { headers: origin, data: { name: "cleanup.txt", mimeType: "text/plain", size: 7, publicId: asset.public_id, resourceType: "raw", url: asset.secure_url } });
  expect(confirmed.status()).toBe(201);
  const cleanup = (await confirmed.json()).data.file;
  expect((await context.request.delete(`${api}/files/${cleanup.id}`, { headers: origin })).ok()).toBe(true);
  await page.reload();
  const cleanupRow = page.locator(".vd-trash-row").filter({ hasText: "cleanup.txt" });
  await cleanupRow.getByRole("button", { name: "Permanently delete", exact: true }).click();
  const purge = page.getByRole("dialog", { name: "Permanently delete this item?", exact: true });
  await purge.getByRole("button", { name: "Permanently delete", exact: true }).click();
  await expect(purge.getByRole("alert")).toContainText("1 could not be deleted");
  await purge.getByRole("button", { name: "Permanently delete", exact: true }).click();
  await expect(purge).toBeHidden();
  await expect(cleanupRow).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("trash.png"), fullPage: true });
});

test("folder navigation, rename, keyboard dialogs and restore destination", async ({ page, context }, info) => {
  await register(page, info);
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create folder", exact: true });
  await dialog.getByRole("textbox", { name: "Folder name", exact: true }).fill("Research");
  await dialog.getByRole("button", { name: "Create folder", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Select items", exact: true }).click();
  const folder = page.getByRole("group", { name: "Research", exact: true });
  await folder.getByRole("checkbox", { name: "Select Research", exact: true }).check();
  await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Done selecting", exact: true }).click();
  await folder.getByText("Research", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Research", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Folder name", exact: true }).fill("Drafts");
  const axe = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations).toEqual([]);
  await dialog.press("Escape");
  await expect(page.getByRole("button", { name: "New folder", exact: true })).toBeFocused();
  await upload(page, "nested.txt");
  await minimize(page);
  await expect.poll(async () => (await getFile(context, "nested.txt"))?.name).toBe("nested.txt");
  await page.reload();
  await fileMenu(page, "nested.txt", "Rename");
  const rename = page.getByRole("dialog", { name: "Rename file", exact: true });
  await rename.getByRole("textbox", { name: "File name", exact: true }).fill("Final notes");
  await rename.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("group", { name: "Final notes.txt", exact: true })).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("folder-explorer.png"), fullPage: true });
});

test("account sharing, recipient notifications, settings and revoked access", async ({ page, context }, info) => {
  const owner = await register(page, info);
  await upload(page, "team.txt"); await minimize(page);
  await expect.poll(async () => (await getFile(context, "team.txt"))?.name).toBe("team.txt");
  const recipientContext = await context.browser().newContext();
  await recipientContext.setExtraHTTPHeaders({ "X-Forwarded-For": `198.19.1.${++counter}` }); await providers(recipientContext);
  const email = `recipient_${Date.now()}@example.test`;
  const created = await recipientContext.request.post(`${api}/auth/register`, { headers: origin, data: { username: `recipient_${Date.now()}`, email, password } });
  expect(created.status()).toBe(201);
  await fileMenu(page, "team.txt", "Share");
  const share = page.getByRole("dialog", { name: "Share file", exact: true });
  await share.getByRole("tab", { name: "Share with account", exact: true }).click();
  await share.getByRole("textbox", { name: "Account email or username", exact: true }).fill(email);
  await share.getByRole("button", { name: "Grant access", exact: true }).click();
  await expect(share).toContainText(email);
  await share.press("Escape");
  await navigate(page, "/shared-by-me", "Shared by me", info);
  await expect(page.getByText("team.txt", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("shared-by-me.png"), fullPage: true });
  await navigate(page, "/recent", "Recent uploads", info);
  await expect(page.getByText("team.txt", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("recent-uploads.png"), fullPage: true });
  const recipient = await recipientContext.newPage();
  await recipient.goto("http://localhost:4173/shared");
  await expect(recipient.getByRole("heading", { name: "Shared with me", exact: true })).toBeVisible();
  await expect(recipient.getByText("team.txt", { exact: true }).first()).toBeVisible();
  await recipient.getByRole("button", { name: /^Notifications/ }).click();
  await expect(recipient.getByText("New File Shared", { exact: true })).toBeVisible();
  await recipient.getByRole("button", { name: "Mark all read", exact: true }).click();
  await expect(recipient.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
  await recipient.keyboard.press("Escape");
  await navigate(page, "/profile", "Account settings", info);
  await page.getByLabel("Profile picture file", { exact: true }).setInputFiles({ name: "avatar.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=", "base64") });
  await expect(page.getByRole("button", { name: "Change picture", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove picture", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove profile picture", exact: true }).getByRole("button", { name: "Remove picture", exact: true }).click();
  await expect(page.getByRole("button", { name: "Upload picture", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Username", exact: true }).fill(`${owner.name}_new`);
  await page.getByRole("button", { name: "Save username", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByLabel(/^Current password/).fill(password);
  await page.getByLabel(/^New password/).fill("new-fixture-password-123");
  await page.getByLabel(/^Confirm new password/).fill("new-fixture-password-123");
  await page.getByRole("button", { name: "Save password", exact: true }).click();
  await expect(page.getByLabel(/^New password/)).toHaveValue("");
  await page.screenshot({ path: info.outputPath("account-settings.png"), fullPage: true });
  for (const width of [320, 768, 1440]) { await page.setViewportSize({ width, height: 1000 }); await noOverflow(page); }
  const file = await getFile(context, "team.txt");
  const recipientTicket = (await (await recipientContext.request.get(`${api}/files/${file.id}`)).json()).data.file.url;
  await page.locator('.vd-sidebar a[href="/shared-by-me"]').first().click();
  await page.getByRole("button", { name: "Manage access", exact: true }).click();
  await share.getByRole("tab", { name: "Share with account", exact: true }).click();
  await share.getByRole("button", { name: /^Remove access for / }).click();
  await expect(share.getByRole("button", { name: /^Remove access for / })).toHaveCount(0);
  await share.press("Escape");
  await recipient.reload(); await expect(recipient.getByText("team.txt", { exact: true })).toHaveCount(0);
  expect((await recipientContext.request.get(recipientTicket)).status()).toBe(404);
  await recipientContext.close();
  for (const [path, title] of [["/shared", "Shared with me"], ["/shared-by-me", "Shared by me"], ["/recent", "Recent uploads"], ["/trash", "Trash"], ["/storage", "Storage"], ["/profile", "Account settings"]]) {
    await page.goto(path); await expect(page.getByRole("heading", { name: title, exact: true }).first()).toBeVisible();
    await expect(page.locator("#vault-main [aria-busy=true]")).toHaveCount(0);
    const result = await new AxeBuilder({ page }).include("#vault-main").withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(result.violations, `${title} accessibility`).toEqual([]);
    await noOverflow(page);
  }
});

test("request errors, reserved quota, sign-out confirmation and public routes", async ({ page, context }, info) => {
  const owner = await register(page, info);
  let failed = true;
  await context.route("**/api/v1/files/storage-stats", route => failed ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "Fixture storage unavailable" }) }) : route.fallback());
  await navigate(page, "/storage", "Storage", info);
  await expect(page.getByRole("alert").filter({ hasText: "Fixture storage unavailable" }).first()).toBeVisible();
  failed = false; await page.getByRole("button", { name: /Try again/ }).first().click();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  const largeRequest = page.waitForRequest(request => request.url().includes("/api/v1/files?") && new URL(request.url()).searchParams.get("minSize") === "10485761");
  await page.getByRole("link", { name: "View large files" }).click();
  const largeUrl = new URL((await largeRequest).url()); expect(largeUrl.searchParams.has("folderId")).toBe(false); expect(largeUrl.searchParams.get("sortBy")).toBe("size");
  await expect(page.getByRole("combobox", { name: "Filter files by size", exact: true })).toContainText("Over 10 MB");
  await navigate(page, "/storage", "Storage", info);
  for (let i = 0; i < 10; i++) expect((await context.request.post(`${api}/files/sign-upload`, { headers: origin, data: { filename: `reserved-${i}.txt`, mimeType: "text/plain", size: 104857600 } })).ok()).toBe(true);
  expect((await context.request.post(`${api}/files/sign-upload`, { headers: origin, data: { filename: "last-reservation.txt", mimeType: "text/plain", size: 25165824 } })).ok()).toBe(true);
  expect((await context.request.post(`${api}/files/sign-upload`, { headers: origin, data: { filename: "overflow.txt", mimeType: "text/plain", size: 1 } })).status()).toBe(409);
  await page.reload(); await expect(page.getByText(/1 GB|1 GiB/).first()).toBeVisible();
  await expect(page.getByRole("meter", { name: "Storage usage" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("storage.png"), fullPage: true });
  // A rejected upload stays unfinished until resolved/removed and protects sign-out.
  await navigate(page, "/dashboard", "My files", info);
  await upload(page, "quota.txt"); await minimize(page);
  await navigate(page, "/profile", "Account settings", info);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Stop uploads and sign out?", exact: true });
  await expect(confirm).toBeVisible(); await confirm.getByRole("button", { name: "Stay", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await confirm.getByRole("button", { name: "Stop uploads and sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.locator("#login-identifier").fill(owner.email); await page.locator("#login-password").fill(password); await page.locator("#login-submit").click();
  await expect(page.getByRole("heading", { name: "My files", exact: true })).toBeVisible();
  // Model a cold CI visit: a non-empty Suspense fallback is not route readiness.
  await page.route(/\/assets\/(?:TermsPage|PrivacyPage|NotFoundPage)-[^/]+\.js(?:\?.*)?$/, async route => {
    await new Promise(resolve => setTimeout(resolve, 250));
    await route.continue();
  });
  for (const [path, heading] of [
    ["/", /Your files,.*organized\./],
    ["/terms", "Terms of Service"],
    ["/privacy", "Privacy Policy"],
    ["/missing-page", "Page not found."],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true }), `${path} renders its page heading`).toBeVisible();
  }
});
