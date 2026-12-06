import { defineConfig } from "@playwright/test";
import landing from "./playwright.landing.config.js";

export default defineConfig({
  ...landing,
  outputDir: "./test-results/motion",
  testMatch: /motion\.spec\.js/,
  use: { ...landing.use, video: "on" },
  projects: landing.projects.map(project => ({ ...project, name: project.name.replace("landing", "motion") })),
});
