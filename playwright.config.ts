import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests (`pnpm test:browser`, ARCHITECTURE.md #107): Chromium against a production build
 * that is already running (`pnpm build && pnpm start`), as for `pnpm test:e2e`. Locally they use the
 * installed Google Chrome, so nothing is downloaded; CI installs the Chromium this Playwright version
 * pins. One worker and no retries: the smoke test uses the global setup's learner and each journey
 * test signs up its own (e2e/browser/fresh-learner.ts), but they all share the test prompts and one
 * server, and a retry would repeat counted writes and hide a flaky test.
 *
 * Run this suite after `pnpm test:e2e`, never at the same time on one database: both add and
 * remove every `e2e-` test prompt.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e/browser",
  testMatch: "**/*.spec.ts",
  globalSetup: "./e2e/browser/global-setup.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: BASE_URL,
    // Written by the global setup for its learner, and deleted afterwards (git-ignored).
    storageState: "e2e/browser/.auth/learner.json",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
  ],
});
