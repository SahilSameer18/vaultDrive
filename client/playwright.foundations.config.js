import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results-foundations",
  testMatch: /foundations\.spec\.js/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:5174", trace: "retain-on-failure" },
  projects: [
    { name: "foundations-desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } } },
    { name: "foundations-tablet", use: { browserName: "chromium", viewport: { width: 768, height: 1024 } } },
    { name: "foundations-mobile", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock",
    url: "http://127.0.0.1:5174/__design",
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
