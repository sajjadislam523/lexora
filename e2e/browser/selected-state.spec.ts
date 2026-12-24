import type { Locator, Page } from "@playwright/test";

import { someIp } from "../learners";
import { expect, test } from "./fresh-learner";

/**
 * Selected, pressed and current states shown with more than colour (P17.1, docs/DESIGN.md §12), as
 * the browser paints them, in both themes: an outline on the active segment, a tick on chosen
 * chips and radio segments, a dot on a chosen answer, an ink bar in the icon rail and an underline
 * on the current header link. Which marks each component draws is unit-tested in
 * `test/selected-state.test.ts`.
 */
test.use({ extraHTTPHeaders: { "x-forwarded-for": someIp() } });

const SCHEMES = ["light", "dark"] as const;

/** The colour of a 1px+ top border, or null when there is none to see. */
const borderColour = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const visible =
      parseFloat(style.borderTopWidth) >= 1 && style.borderTopColor !== "rgba(0, 0, 0, 0)";
    return visible ? style.borderTopColor : null;
  });

const underlined = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).textDecorationLine.includes("underline"));

/** The `::before` bar: its width in px, and whether it has a colour. */
const bar = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element, "::before");
    return {
      width: style.content === "none" ? 0 : parseFloat(style.width),
      coloured: style.backgroundColor !== "rgba(0, 0, 0, 0)",
    };
  });

/** Whether the element holds an icon that is drawn (not display: none). */
const hasVisibleIcon = (locator: Locator) =>
  locator.evaluate((element) =>
    [...element.querySelectorAll("svg")].some((svg) => getComputedStyle(svg).display !== "none"),
  );

async function scheme(page: Page, colorScheme: (typeof SCHEMES)[number]) {
  await page.emulateMedia({ colorScheme });
}

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const colorScheme of SCHEMES) {
    test(`design-system controls mark their state without colour alone (${colorScheme})`, async ({
      page,
    }) => {
      await scheme(page, colorScheme);
      await page.goto("/design-system");

      // Segmented tabs: the active segment is outlined, the others aren't, and the outline moves.
      const segments = page.locator("[data-slot=tabs-list][data-variant=default]").first();
      const tabs = segments.getByRole("tab");
      const active = segments.getByRole("tab", { selected: true });
      expect(await borderColour(active)).not.toBeNull();
      const count = await tabs.count();
      expect(count).toBeGreaterThan(1);
      for (let i = 0; i < count; i++) {
        const tab = tabs.nth(i);
        if ((await tab.getAttribute("aria-selected")) === "true") continue;
        expect(await borderColour(tab)).toBeNull();
      }
      const otherName = await segments.getByRole("tab", { selected: false }).first().innerText();
      const other = segments.getByRole("tab", { name: otherName, exact: true });
      await other.click();
      await expect(other).toHaveAttribute("aria-selected", "true");
      // The outline fades in.
      await expect.poll(() => borderColour(other)).not.toBeNull();

      // Filter chips: a pressed chip shows a tick, an unpressed one has no icon.
      const chips = page.getByRole("group", { name: "Filter by category" }).getByRole("button");
      // Pinned by position, which doesn't change when the chip is pressed.
      const pressedStates = await chips.evaluateAll((all) =>
        all.map((chip) => chip.getAttribute("aria-pressed")),
      );
      expect(pressedStates).toContain("false");
      const unpressed = chips.nth(pressedStates.indexOf("false"));
      expect(await hasVisibleIcon(unpressed)).toBe(false);
      await unpressed.click();
      await expect(unpressed).toHaveAttribute("aria-pressed", "true");
      expect(await hasVisibleIcon(unpressed)).toBe(true);

      // Filter links: the current one shows a tick.
      const links = page.getByRole("navigation", { name: "Filter by learning state (sample)" });
      expect(await hasVisibleIcon(links.locator('[aria-current="page"]'))).toBe(true);
      expect(await hasVisibleIcon(links.getByRole("link").nth(1))).toBe(false);

      // A chosen answer: a dot mark and hidden text.
      const chosen = page.locator("[data-slot=choice-option][data-state=selected]").first();
      expect(await hasVisibleIcon(chosen)).toBe(true);
      await expect(chosen).toContainText("Your choice");

      // The icon rail: the active item has the 2px bar, the others none.
      const rail = page.getByRole("navigation", { name: "Icon rail preview" });
      const activeBar = await bar(rail.locator('a[aria-current="page"]'));
      expect(activeBar).toEqual({ width: 2, coloured: true });
      expect((await bar(rail.locator("a:not([aria-current])").first())).width).toBe(0);
    });

    test(`the header underlines the current page (${colorScheme})`, async ({ page }) => {
      await scheme(page, colorScheme);
      await page.goto("/explore");
      const main = page.getByRole("navigation", { name: "Main" });
      expect(await underlined(main.getByRole("link", { name: "Explore" }))).toBe(true);
      expect(await underlined(main.getByRole("link", { name: "How it works" }))).toBe(false);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Open menu" }).click();
      const sheet = page.getByRole("dialog").getByRole("navigation", { name: "Main" });
      const current = sheet.getByRole("link", { name: "Explore" });
      await expect(current).toHaveAttribute("aria-current", "page");
      expect(await underlined(current)).toBe(true);
      expect(await underlined(sheet.getByRole("link", { name: "How it works" }))).toBe(false);
    });

    test(`the chosen answer in the context tool has a mark (${colorScheme})`, async ({ page }) => {
      await scheme(page, colorScheme);
      await page.goto("/");
      const answers = page.getByRole("button", { name: /^Try “.+” in the sentence$/ });
      const first = answers.first();
      await expect(first).toHaveAttribute("aria-pressed", "false");
      expect(await hasVisibleIcon(first)).toBe(false);
      await first.click();
      await expect(first).toHaveAttribute("aria-pressed", "true");
      expect(await hasVisibleIcon(first)).toBe(true);
      expect(await hasVisibleIcon(answers.nth(1))).toBe(false);
    });
  }
});

for (const colorScheme of SCHEMES) {
  test(`Settings and the icon rail mark their state without colour alone (${colorScheme})`, async ({
    page,
  }) => {
    await scheme(page, colorScheme);
    await page.goto("/settings");

    // The Focus choice: the checked option is ticked and outlined, before anything is saved.
    const focus = page.getByRole("group", { name: "Focus" });
    const label = (name: string) => focus.locator("label").filter({ hasText: name });
    const checked = focus.locator("label:has(input:checked)");
    expect(await hasVisibleIcon(checked)).toBe(true);
    expect(await borderColour(checked)).not.toBeNull();
    expect(await hasVisibleIcon(label("Speaking"))).toBe(false);
    expect(await borderColour(label("Speaking"))).toBeNull();

    await label("Speaking").click();
    await expect(focus.getByRole("radio", { name: "Speaking" })).toBeChecked();
    expect(await hasVisibleIcon(label("Speaking"))).toBe(true);
    // The outline fades in.
    await expect.poll(() => borderColour(label("Speaking"))).not.toBeNull();
    expect(await hasVisibleIcon(label("Not set"))).toBe(false);

    // The theme choice has the same outline.
    const theme = page.getByRole("group", { name: "Theme" });
    expect(await borderColour(theme.locator("label:has(input:checked)"))).not.toBeNull();

    // The icon rail on a desktop screen.
    await page.goto("/home");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.locator('a[aria-current="page"]')).toBeVisible();
    expect(await bar(nav.locator('a[aria-current="page"]'))).toEqual({ width: 2, coloured: true });
    expect((await bar(nav.locator("a:not([aria-current])").first())).width).toBe(0);
  });
}
