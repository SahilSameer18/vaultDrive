import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const captures = fileURLToPath(new URL("../../docs/design/phase-5-auth/", import.meta.url));
const googleStub = `window.google={accounts:{id:{initialize(options){window.googleCredential=options.callback;},renderButton(host,options){const button=document.createElement('button');button.textContent='Continue with Google';button.style.cssText='height:44px;border:1px solid #aaa;border-radius:999px;background:white;color:#20212b;font:500 14px sans-serif;max-width:100%';button.style.width=options.width+'px';button.onclick=()=>window.googleCredential({credential:'test-credential'});host.replaceChildren(button);},cancel(){}}}};`;

test.beforeEach(async ({ context }) => {
  await context.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "text/javascript", body: googleStub }));
  await context.route("**/api/v1/**", route => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ message: "Signed out" }) }));
});
test.beforeAll(async () => { await mkdir(captures, { recursive: true }); });

async function noOverflow(page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }

test("auth pages preserve accessible forms and approved responsive layouts", async ({ page }, info) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  for (const mode of ["login", "register"]) {
    await page.goto(`/${mode}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(mode === "login" ? "Welcome back." : "Your vault starts here.");
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".vd-auth__art img").evaluate(image => image.decode());
    const password = page.locator(`#${mode}-password`);
    await expect(password).toHaveAttribute("placeholder", mode === "login" ? "Enter your password" : "Create a password");
    await expect(page.locator(mode === "login" ? "#login-identifier" : "#register-email")).toHaveAttribute("placeholder", "you@example.com");
    if (mode === "register") await expect(page.locator("#register-username")).toHaveAttribute("placeholder", "e.g. aanya_shah");
    await password.fill("example-password");
    await page.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password", exact: true }).click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
    await password.clear();
    await noOverflow(page);
    expect((await new AxeBuilder({ page }).include(".vd-auth").analyze()).violations).toEqual([]);
    await page.screenshot({ path: `${captures}/${mode}-${info.project.name}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
});

test("registration validates fields, preserves input and separates duplicate errors", async ({ page }) => {
  await page.goto("/register?email=aanya%40example.com");
  await expect(page.locator("#register-email")).toHaveValue("aanya@example.com");
  await page.locator("#register-submit").click();
  await expect(page.locator("#register-username")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#register-username")).toBeFocused();
  await page.locator("#register-username").fill("aanya_shah");
  await expect(page.locator("#register-username")).toBeFocused();
  await page.locator("#register-password").fill("é".repeat(37));
  await page.locator("#register-submit").click();
  await expect(page.locator("#register-password-error")).toContainText("72 UTF-8 bytes");
  await page.locator("#register-password").fill("valid-password");
  let payload;
  await page.route("**/api/v1/auth/register", route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ message: "Username is already taken" }) });
  });
  await page.locator("#register-submit").click();
  await expect(page.locator("#register-username-error")).toContainText("already taken");
  await expect(page.locator("#register-email")).toHaveValue("aanya@example.com");
  expect(payload).toEqual({ username: "aanya_shah", email: "aanya@example.com", password: "valid-password" });
});

test("autofilled auth inputs retain the light surface while focused", async ({ page, context }) => {
  await page.goto("/login");
  const input = page.locator("#login-identifier");
  await input.fill("testing"); await input.focus();
  const client = await context.newCDPSession(page);
  try {
    await client.send("DOM.enable"); await client.send("CSS.enable");
    const { root } = await client.send("DOM.getDocument");
    const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#login-identifier" });
    await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["autofill", "focus"] });
    expect(await input.evaluate(element => element.matches(":-webkit-autofill"))).toBe(true);
    const colors = await input.evaluate(element => {
      const style = getComputedStyle(element);
      return { shadow: style.boxShadow, text: style.webkitTextFillColor, caret: style.caretColor };
    });
    expect(colors.shadow).toContain("rgb(252, 251, 253)");
    expect(colors.text).toBe("rgb(32, 33, 43)");
    expect(colors.caret).toBe("rgb(32, 33, 43)");
  } finally { await client.detach(); }
});

test("email errors, pending state and Google callbacks do not compete", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#login-identifier").fill(" aanya ");
  await page.locator("#login-password").fill("valid-password");
  await page.route("**/api/v1/auth/login", route => route.abort());
  await page.locator("#login-submit").click();
  await expect(page.getByRole("alert")).toContainText("Check your connection");
  await expect(page.locator("#login-identifier")).toHaveValue(" aanya ");
  await page.unroute("**/api/v1/auth/login");
  let release, count = 0;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route("**/api/v1/auth/login", async route => { count++; await gate; await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ message: "Invalid credentials" }) }); });
  try {
    await page.locator("#login-submit").click();
    await expect(page.locator("#login-submit")).toBeDisabled();
    await expect(page.locator(".vd-auth__google")).toHaveAttribute("inert", "");
    await page.evaluate(() => window.googleCredential?.({ credential: "late-google-credential" }));
    expect(count).toBe(1);
    release();
    await expect(page.getByRole("alert")).toContainText("incorrect");
    await expect(page.locator("#login-submit")).toBeEnabled();
  } finally { release(); }
  await page.route("**/api/v1/auth/google", route => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.getByRole("button", { name: "Continue with Google", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("temporarily unavailable");
  await expect(page.locator("#login-submit")).toBeEnabled();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/register");
  await expect(page.getByRole("button", { name: "Continue with Google", exact: true })).toBeVisible();
  await noOverflow(page);
  await page.locator("#register-submit").scrollIntoViewIfNeeded();
  await expect(page.locator("#register-submit")).toBeVisible();
});
