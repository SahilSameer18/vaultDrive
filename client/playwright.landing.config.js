import { defineConfig } from "@playwright/test";

export default defineConfig({
  outputDir: "./test-results/landing",
  testDir: "./e2e", testMatch: /landing\.spec\.js/, workers: 1, retries: 0,
  timeout: 30_000, reporter: "list",
  use: { baseURL: "http://127.0.0.1:5175", trace: "retain-on-failure" },
  projects: [
    { name: "landing-desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } } },
    { name: "landing-tablet", use: { browserName: "chromium", viewport: { width: 768, height: 1024 } } },
    { name: "landing-mobile", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5175 --strictPort --bypass-lock",
    url: "http://127.0.0.1:5175", timeout: 60_000, reuseExistingServer: false,
  },
});
