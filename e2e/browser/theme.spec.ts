import { expect, type Page } from "@playwright/test";

import { DEVICE_DARK, THEME_KEY } from "../../src/lib/theme-script";
import { someIp } from "../learners";
import { test } from "./fresh-learner";

/**
 * The theme in a browser (Phase 16): chosen by keyboard in Settings and, signed out, in the public
 * footer; right before anything is painted; kept after a reload; and followed when the device or
 * another tab changes. The error pages keep it too (P17.3). What each choice means is unit-tested in
 * `src/lib/theme.test.ts`.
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

/** Records whether each frame is dark, from the first with a <body>. */
async function recordFrames(page: Page) {
  await page.addInitScript(() => {
    const frames: boolean[] = [];
    Object.assign(window, { frames });
    const frame = () => {
      if (document.body) {
        frames.push(getComputedStyle(document.documentElement).colorScheme === "dark");
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
const framesOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { frames: boolean[] }).frames);

const choose = (page: Page, theme: "light" | "dark") =>
  page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [
    THEME_KEY,
    theme,
  ] as const);

for (const [chosen, device] of [
  ["dark", "light"],
  ["light", "dark"],
] as const) {
  test(`a signed-in page that doesn't exist is ${chosen} before React runs, on a ${device} device`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: device });
    await choose(page, chosen);
    // No script file arrives, so React never starts: this is the page as the server sent it.
    await page.route("**/_next/static/**/*.js*", (route) => route.abort());
    const response = await page.goto("/writing/task-3");
    expect(response!.status()).toBe(404);
    // Next.js's empty shell, not the root layout.
    await expect(page.locator("html#__next_error__")).toBeAttached();
    expect(await isDark(page)).toBe(chosen === "dark");
  });
}

test("a signed-in page that doesn't exist stays dark while React fills it in", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await choose(page, "dark");
  await recordFrames(page);
  await page.goto("/writing/task-3");
  await expect(page.locator("h1")).toBeVisible();
  const frames = await framesOf(page);
  expect(frames.length).toBeGreaterThan(0);
  expect(frames).not.toContain(false);
});

test("the page that replaces a failed root layout stays dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await choose(page, "dark");
  await recordFrames(page);
  // The root layout's own ThemeSync asks for the device's theme first; the script doesn't have to
  // once Dark is chosen. Failing that one call makes the layout fail, with no route made for it.
  await page.addInitScript((query) => {
    const { matchMedia } = window;
    let failed = false;
    window.matchMedia = (asked) => {
      if (failed || asked !== query) return matchMedia.call(window, asked);
      failed = true;
      throw new Error("The root layout fails once (e2e)");
    };
  }, DEVICE_DARK);
  await page.goto("/explore");
  // Its own title: `app/error.tsx` has the same heading.
  await expect(page).toHaveTitle("Lexora isn’t available");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const frames = await framesOf(page);
  expect(frames.length).toBeGreaterThan(0);
  expect(frames).not.toContain(false);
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
