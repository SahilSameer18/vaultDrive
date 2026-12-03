import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function openGallery(page) {
  await page.goto("/__design");
  await expect(page.getByRole("heading", { name: "VaultDrive foundations", exact: true })).toBeVisible();
}

async function surfaceColors(page) {
  return page.locator(".vd-surface").evaluateAll((regions) => regions.map((region) => ({
    surface: region.dataset.surface ?? "light",
    background: getComputedStyle(region).backgroundColor,
    color: getComputedStyle(region).color,
  })));
}

test("forms show validation, password visibility and an actual save result", async ({ page }) => {
  await openGallery(page);
  const project = page.getByRole("textbox", { name: "Project name", exact: true });
  await page.getByRole("button", { name: "Save sample", exact: true }).click();
  await expect(project).toHaveAttribute("aria-invalid", "true");
  await expect(project).toHaveAttribute("aria-describedby", /\S/);
  await project.fill("Architecture archive");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("a-valid-sample-password");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password", exact: true }).click();
  await expect(password).toHaveAttribute("type", "password");
  const favourite = page.getByRole("checkbox", { name: "Keep this file in favourites", exact: true });
  await favourite.check();
  await expect(favourite).toBeChecked();
  await page.getByRole("button", { name: "Save sample", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /saved/i }).first()).toBeVisible();
});

test("dialog, menu, tabs and tooltip work from the keyboard", async ({ page }) => {
  await openGallery(page);
  const trigger = page.getByRole("button", { name: "Open sample dialog", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Create folder", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Folder name", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();

  const menuTrigger = page.getByRole("button", { name: "File actions", exact: true });
  await menuTrigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Open", exact: true })).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem", { name: "Rename", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(menuTrigger).toBeFocused();
  await menuTrigger.click();
  await menu.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rename selected" })).toBeVisible();

  const tabs = page.getByRole("tablist", { name: "Preview examples", exact: true });
  await tabs.getByRole("tab", { name: "Files", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  const details = tabs.getByRole("tab", { name: "Details", exact: true });
  await expect(details).toBeFocused();
  await expect(details).toHaveAttribute("aria-selected", "true");
  const panelId = await details.getAttribute("aria-controls");
  expect(panelId).toBeTruthy();
  await expect(page.locator(`[id="${panelId}"]`)).toBeVisible();
  const tooltipTrigger = page.getByRole("button", { name: "Download sample", exact: true });
  await tooltipTrigger.focus();
  await expect(page.getByRole("tooltip", { name: "Download sample", exact: true })).toBeVisible();
});

test("mixed surfaces ignore OS and stale preferences and respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openGallery(page);
  const original = await surfaceColors(page);
  expect(original.some((region) => region.surface === "charcoal")).toBe(true);
  await page.evaluate(() => {
    for (const key of ["theme", "vaultdrive-theme", "vaultdrive:theme"]) localStorage.setItem(key, "dark");
  });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "VaultDrive foundations", exact: true })).toBeVisible();
  expect(await surfaceColors(page)).toEqual(original);
  await expect(page.getByRole("button", { name: /^(light|dark|system)( mode| theme)?$/i })).toHaveCount(0);
  const overflow = await page.evaluate(() => ({ width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(overflow.content).toBeLessThanOrEqual(overflow.width + 1);
  await page.getByRole("button", { name: "Open sample dialog", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Create folder", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((animation) => {
    const timing = animation.effect?.getComputedTiming();
    return animation.playState === "running" && (timing?.activeDuration ?? 0) > 50;
  }).length)).toBe(0);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await page.emulateMedia({ forcedColors: "active" });
  const focusTarget = page.getByRole("button", { name: "Open sample dialog", exact: true });
  await focusTarget.focus();
  await expect(focusTarget).toBeFocused();
  expect(await focusTarget.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
});

test("self-hosted font loads with equal numeric advances and a usable fallback", async ({ page }) => {
  await openGallery(page);
  const specimen = page.getByTestId("numeric-specimen");
  await expect(specimen).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const measurements = await specimen.evaluate((element) => {
    const style = getComputedStyle(element);
    const loaded = [...document.fonts].some((face) => face.family.replaceAll('"', "").includes("Manrope") && face.status === "loaded");
    const spreads = [400, 500, 600].map((weight) => {
      const widths = [..."0123456789"].map((digit) => {
        const span = document.createElement("span");
        Object.assign(span.style, { fontFamily: "Manrope, sans-serif", fontSize: "16px", fontWeight: String(weight), fontVariantNumeric: "tabular-nums", position: "absolute", visibility: "hidden", whiteSpace: "pre" });
        span.textContent = digit.repeat(6);
        document.body.append(span);
        const width = span.getBoundingClientRect().width;
        span.remove();
        return width;
      });
      return Math.max(...widths) - Math.min(...widths);
    });
    return { loaded, family: style.fontFamily, spreads };
  });
  expect(measurements.loaded).toBe(true);
  expect(measurements.family).toContain("Manrope");
  for (const spread of measurements.spreads) expect(spread).toBeLessThan(0.1);

  const fallback = await page.context().newPage();
  await fallback.route("**/fonts/*.woff2", (route) => route.abort());
  await openGallery(fallback);
  await fallback.evaluate(() => document.fonts.ready);
  expect(await fallback.evaluate(() => [...document.fonts].some((face) => face.family.includes("Manrope") && face.status === "loaded"))).toBe(false);
  await expect(fallback.getByRole("textbox", { name: "Project name", exact: true })).toBeVisible();
  expect(await fallback.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await fallback.close();
});

test("notifications pause on hover and focus, defer behind dialogs and dismiss truthfully", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "foundations-desktop", "Timer behavior is shared; touch layouts are covered by the other gallery checks.");
  // Install before Motion loads so animation and timeout clocks share one origin.
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGallery(page);
  const showSuccess = page.getByRole("button", { name: "Show success message", exact: true });
  const success = page.getByRole("status").filter({ hasText: "Sample file saved" });
  await showSuccess.click();
  await expect(success).toBeVisible();
  await success.hover();
  await page.clock.fastForward(4500);
  await expect(success).toBeVisible();
  await page.getByRole("heading", { name: "VaultDrive foundations", exact: true }).hover();
  await page.clock.fastForward(4500);
  await expect(success).not.toBeVisible();

  await showSuccess.click();
  const successCard = page.locator(".vd-toast").filter({ hasText: "Sample file saved" });
  await successCard.getByRole("button", { name: "Dismiss notification", exact: true }).focus();
  await page.clock.fastForward(4500);
  await expect(success).toBeVisible();
  await showSuccess.focus();
  await page.clock.fastForward(4500);
  await expect(success).not.toBeVisible();

  await page.getByRole("button", { name: "Show error message", exact: true }).click();
  const error = page.getByRole("alert").filter({ hasText: "Sample request failed. You can try again." });
  await page.clock.fastForward(20_000);
  await expect(error).toBeVisible();
  await page.getByRole("button", { name: "Open sample dialog", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Create folder", exact: true })).toBeVisible();
  await expect(error).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(error).toBeVisible();
  await page.locator(".vd-toast").filter({ hasText: "Sample request failed." }).getByRole("button", { name: "Dismiss notification", exact: true }).click();
  await expect(error).not.toBeVisible();
});

test("gallery passes scoped accessibility rules with both surface contexts and an open dialog", async ({ page }, testInfo) => {
  await openGallery(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath("foundations-gallery.png"), fullPage: true });
  const audit = () => new AxeBuilder({ page }).include(".vd-design").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect((await audit()).violations).toEqual([]);
  await page.getByRole("button", { name: "Open sample dialog", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Create folder", exact: true })).toBeVisible();
  expect((await audit()).violations).toEqual([]);
});
