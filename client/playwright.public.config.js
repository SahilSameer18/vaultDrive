import { defineConfig } from "@playwright/test";
import landing from "./playwright.landing.config.js";

export default defineConfig({
  ...landing,
  outputDir: "./test-results/public",
  testMatch: /public-pages\.spec\.js/,
  projects: landing.projects.map(project => ({ ...project, name: project.name.replace("landing", "public") })),
});
