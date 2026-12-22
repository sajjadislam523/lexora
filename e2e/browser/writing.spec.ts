import { type ConsoleMessage, expect, test } from "@playwright/test";

/**
 * The browser tests' smoke test (P9.12a): a signed-in learner opens the Writing Lab in Chromium and
 * sees it whole, after its rows have streamed in, with no script errors; a visitor is sent to sign
 * in. P9.12b adds the Writing journeys that only a browser can prove.
 */

/**
 * Errors a production build logs only off Vercel, or that no page causes: Vercel Analytics loads its
 * script from a path only Vercel serves, so `next start` answers 404 and Chrome then refuses to run
 * the reply; and the app has no favicon yet, so Chrome's own request for one gets a 404.
 */
function notOurs(message: ConsoleMessage) {
  const analytics = "/_vercel/insights/script.js";
  if (message.location().url.endsWith(analytics) || message.text().includes(analytics)) return true;
  return message.location().url.endsWith("/favicon.ico");
}

test.describe("a signed-in learner", () => {
  test("opens the Writing Lab", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`page error: ${error.name}`));
    page.on("console", (message) => {
      if (message.type() !== "error" || notOurs(message)) return;
      errors.push(`console error at ${message.location().url}`);
    });

    const response = await page.goto("/writing");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/writing$/);
    await expect(page).toHaveTitle("Writing Lab · Lexora");
    await expect(page.getByRole("heading", { level: 1, name: "Writing Lab" })).toBeVisible();

    const tasks = page.getByRole("region", { name: "Academic tasks" }).getByRole("link");
    await expect(tasks).toHaveCount(2);
    await expect(tasks.nth(0)).toHaveAttribute("href", "/writing/task-1");
    await expect(tasks.nth(1)).toHaveAttribute("href", "/writing/task-2");

    // A new learner: the rows stream in after a skeleton (P9.10b), then say there are none.
    const attempts = page.getByRole("region", { name: "Recent attempts" });
    await expect(attempts.getByText("No attempts yet")).toBeVisible();
    await expect(page.getByText("Loading your recent attempts…")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("a visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("is sent to sign in", async ({ page }) => {
    await page.goto("/writing");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fwriting$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  });
});
