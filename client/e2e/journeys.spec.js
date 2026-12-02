import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const api = "http://localhost:3001/api/v1";
const origin = { Origin: "http://localhost:4173" };

test.beforeEach(async ({ context }) => {
  // Provider requests are intercepted; no test account or content reaches external services.
  await context.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: "window.google={accounts:{id:{initialize(){},renderButton(){},cancel(){}}}};" }));
  await context.route("https://fonts.googleapis.com/**", (route) => route.fulfill({ contentType: "text/css", body: "" }));
  await context.route("https://api.cloudinary.com/**", async (route) => {
    const request = route.request();
    const form = await new Response(request.postDataBuffer(), { headers: { "Content-Type": request.headers()["content-type"] } }).formData();
    const response = await context.request.post("http://localhost:3001/__fixture/assets", { headers: origin,
      data: { publicId: `${form.get("folder")}/${form.get("public_id")}`, content: await form.get("file").text() } });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(await response.json()) });
  });
});

async function register(page, name) {
  await page.goto("/register");
  await page.getByLabel("Username", { exact: true }).fill(name);
  await page.getByLabel("Email Address", { exact: true }).fill(`${name}@example.test`);
  await page.getByLabel("Master Password", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "Create Account", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${name}` })).toBeVisible();
}

test("register, upload, search, private preview, public share/revoke, trash and restore", async ({ page, context }, info) => {
  const name = `journey_${info.project.name}_${Date.now()}`;
  await register(page, name);
  await page.getByRole("button", { name: "Upload File", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "journey.txt", mimeType: "text/plain", buffer: Buffer.from("private fixture content") });
  await page.getByRole("button", { name: "Upload (1)", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Upload files" })).toBeHidden();
  await expect(page.getByRole("group", { name: "journey.txt", exact: true })).toBeVisible();
  if (info.project.name === "mobile") await page.getByRole("button", { name: "Search files", exact: true }).click();
  await page.getByRole("textbox", { name: "Search files and folders" }).fill("journey");
  const card = page.getByRole("group", { name: "journey.txt", exact: true });
  await card.press("Enter");
  await expect(page.getByRole("dialog", { name: "File preview" })).toContainText("private fixture content");
  await page.getByRole("dialog", { name: "File preview" }).press("Escape");
  // Use actual API routes for share state and then load the real public page.
  const files = await context.request.get(`${api}/files?search=journey`);
  const file = (await files.json()).data.files[0];
  const shared = await context.request.post(`${api}/files/${file.id}/share-link`, { headers: origin });
  const token = (await shared.json()).data.shareToken;
  const publicContext = await page.context().browser().newContext();
  await publicContext.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await publicContext.route("https://fonts.googleapis.com/**", (route) => route.fulfill({ contentType: "text/css", body: "" }));
  const publicPage = await publicContext.newPage();
  await publicPage.goto(`http://localhost:4173/share/${token}`);
  await expect(publicPage.getByRole("heading", { name: "journey.txt" })).toBeVisible();
  expect((await publicContext.request.get(`${api}/files/${file.id}`)).status()).toBe(401);
  expect((await context.request.delete(`${api}/files/${file.id}/share-link`, { headers: origin })).status()).toBe(200);
  expect((await publicContext.request.get(`${api}/files/share/${token}`)).status()).toBe(404);
  await publicContext.close();
  expect((await context.request.delete(`${api}/files/${file.id}`, { headers: origin })).status()).toBe(200);
  const trash = await context.request.get(`${api}/trash`); expect((await trash.json()).data.files.some((item) => item.id === file.id)).toBe(true);
  expect((await context.request.patch(`${api}/trash/${file.id}/restore`, { headers: origin, data: { type: "file" } })).status()).toBe(200);
  await page.reload(); await expect(page.getByRole("group", { name: "journey.txt", exact: true })).toBeVisible();
  const listed = await context.request.get(`${api}/files`);
  const ticket = (await listed.json()).data.files[0].url;
  expect((await context.request.post(`${api}/auth/logout`, { headers: origin })).status()).toBe(200);
  expect((await context.request.get(ticket)).status()).toBe(401);
  await page.goto("/login");
  await page.locator("#login-identifier").fill(`${name}@example.test`);
  await page.locator("#login-password").fill("fixture-password-123");
  await page.locator("#login-submit").click();
  await expect(page.getByRole("heading", { name: `Welcome, ${name}` })).toBeVisible();
});

test("shared explorer preserves folder navigation and dialog keyboard accessibility", async ({ page, context }, info) => {
  const name = `folder_${info.project.name}_${Date.now()}`;
  await register(page, name);
  const created = await context.request.post(`${api}/folders`, { headers: origin, data: { name: "Research" } });
  const folder = (await created.json()).data.folder;
  await page.goto(`/folder/${folder.id}`);
  await expect(page.getByRole("heading", { name: "Research", exact: true })).toBeVisible();
  await expect(page.getByText("This Folder is Empty")).toBeVisible();
  await page.getByRole("button", { name: "New Folder", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create folder" });
  await expect(dialog).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  await dialog.press("Escape");
  await expect(page.getByRole("button", { name: "New Folder", exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("folder-explorer.png"), fullPage: true });
  await info.attach("navigation-metrics", { contentType: "application/json", body: JSON.stringify(await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    return { domContentLoadedMs: entry?.domContentLoadedEventEnd, resources: performance.getEntriesByType("resource").length, viewport: { width: innerWidth, height: innerHeight } };
  })) });
});
