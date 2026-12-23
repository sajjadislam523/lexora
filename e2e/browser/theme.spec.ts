import { expect, type Page } from "@playwright/test";

import { someIp } from "../learners";
import { test } from "./fresh-learner";

/**
 * The theme in a browser (Phase 16): chosen by keyboard in Settings and, signed out, in the public
 * footer; right before anything is painted; kept after a reload; and followed when the device or
 * another tab changes. What each choice means is unit-tested in `src/lib/theme.test.ts`.
 */
test.use({ extraHTTPHeaders: { "x-forwarded-for": someIp() } });

const isDark = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme === "dark");

/** Records the theme as soon as the page has a <body>, before the browser can paint any of it. */
async function recordFirstTheme(page: Page) {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      Object.assign(window, { darkAtFirst: document.documentElement.classList.contains("dark") });
    }).observe(document, { childList: true, subtree: true });
  });
}
const darkAtFirst = (page: Page) =>
  page.evaluate(() => (window as unknown as { darkAtFirst: boolean }).darkAtFirst);

test("a learner chooses a theme in Settings by keyboard, and it is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await recordFirstTheme(page);
  await page.goto("/settings");
  const theme = page.getByRole("group", { name: "Theme" });
  await expect(theme.getByRole("radio", { name: "Match device" })).toBeChecked();
  expect(await isDark(page)).toBe(false);

  await theme.getByRole("radio", { name: "Match device" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(theme.getByRole("radio", { name: "Dark", exact: true })).toBeChecked();
  expect(await isDark(page)).toBe(true);

  await page.reload();
  await expect(theme.getByRole("radio", { name: "Dark", exact: true })).toBeChecked();
  expect([await darkAtFirst(page), await isDark(page)]).toEqual([true, true]);

  // Another page, by a link and by its address.
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page).toHaveURL(/\/home$/);
  expect(await isDark(page)).toBe(true);
  await page.goto("/explore");
  expect(await darkAtFirst(page)).toBe(true);
});

test("a signed-in page that doesn't exist takes the theme too", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/writing/task-3");
  await expect(page.locator("h1")).toBeVisible();
  expect(await isDark(page)).toBe(true);
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("matches the device as it changes, and other tabs, until one is chosen", async ({
    page,
    context,
  }) => {
    await recordFirstTheme(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    expect([await darkAtFirst(page), await isDark(page)]).toEqual([true, true]);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => isDark(page)).toBe(false);

    const other = await context.newPage();
    await other.emulateMedia({ colorScheme: "light" });
    await other.goto("/explore");
    const theme = other.getByRole("contentinfo").getByRole("group", { name: "Theme" });
    await theme.getByText("Dark", { exact: true }).click();
    expect(await isDark(other)).toBe(true);
    await expect.poll(() => isDark(page)).toBe(true);
    await expect(
      page.getByRole("contentinfo").getByRole("radio", { name: "Dark", exact: true }),
    ).toBeChecked();

    await theme.getByText("Match device").click();
    await expect.poll(() => isDark(page)).toBe(false);
  });

  test("printing stays light", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    expect(await isDark(page)).toBe(true);
    await page.emulateMedia({ colorScheme: "dark", media: "print" });
    expect(await isDark(page)).toBe(false);
  });
});
