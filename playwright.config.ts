import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const baseURL = "http://127.0.0.1:4173";
import { defineBddConfig } from "playwright-bdd";
const testDir = defineBddConfig({
  features: "features/*.feature",
  steps: ["framework/drill.ts", "steps/*.ts"],
});
const ui = /ui\.feature\.spec\.[jt]s$/;
export default defineConfig({
  testDir,
  fullyParallel: true,
  workers: Number(process.env.PW_WORKERS ?? 3),
  timeout: Number(process.env.PW_TIMEOUT_MS ?? 30000),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["junit", { outputFile: "reports/results.xml" }],
  ],
  use: {
    baseURL,
    headless: process.env.PW_HEADLESS !== "false",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: { command: "npm start", url: baseURL },
  projects: [
    { name: "api", testMatch: /api\.feature\.spec\.[jt]s$/ },
    {
      name: "chrome",
      testMatch: ui,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          executablePath: process.env.CHROMIUM_PATH,
          slowMo: process.env.DEMO ? 450 : 0,
        },
      },
    },
    { name: "firefox", testMatch: ui, use: devices["Desktop Firefox"] },
    { name: "mobile", testMatch: ui, use: devices["iPhone 13"] },
  ],
});
