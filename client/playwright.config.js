import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e", testIgnore: /foundations\.spec\.js/, fullyParallel: false, workers: 1, retries: 0, timeout: 45_000,
  reporter: "list", globalTeardown: "./e2e/teardown.js",
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: "node --experimental-test-module-mocks ../server/test/e2e/serve.js", url: "http://localhost:4173", timeout: 120_000,
    reuseExistingServer: false, env: { VAULTDRIVE_E2E: "1", NODE_ENV: "test" },
  },
});
