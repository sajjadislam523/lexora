import type { Page } from "@playwright/test";

import { someIp } from "../learners";
import { expect, test } from "./fresh-learner";
import { PERSONAL, practise, PUBLIC } from "./pages";

/**
 * The contrast of all visible text on every page, in both themes, as the browser drew it (P16.5):
 * WCAG AA, 4.5:1, or 3:1 for large text. Typed values and placeholders are included. `src/styles/tokens.test.ts` checks the token pairs; this
 * finds a pair nobody listed.
 */
test.use({ extraHTTPHeaders: { "x-forwarded-for": someIp() } });

/** The theme drawn, how many texts were read, and those below their minimum. */
function readTexts(page: Page) {
  return page.evaluate(() => {
    const context = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    // Any CSS colour, `color-mix()` and `oklab()` included, as red, green, blue and alpha.
    const read = (colour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255] as const;
    };
    const over = (front: readonly number[], back: readonly number[]) =>
      [0, 1, 2].map((i) => front[i]! * front[3]! + back[i]! * (1 - front[3]!)).concat(1);
    const luminance = (colour: readonly number[]) => {
      const [r, g, b] = colour.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const surfaceOf = (element: Element | null): number[] => {
      if (!element) return [255, 255, 255, 1];
      const colour = read(getComputedStyle(element).backgroundColor);
      return colour[3] === 1 ? [...colour] : over(colour, surfaceOf(element.parentElement));
    };

    const low = new Set<string>();
    let count = 0;
    const check = (element: Element, text: string, pseudo?: "::placeholder") => {
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      // Disabled controls and their labels are exempt; so is text only a screen reader gets.
      if (element.closest(":disabled, [aria-disabled='true'], .sr-only")) return;
      if (element.closest("label")?.control?.matches(":disabled")) return;
      count += 1;
      const style = getComputedStyle(element, pseudo);
      const back = surfaceOf(element);
      const colour = [...read(element instanceof SVGElement ? style.fill : style.color)];
      if (pseudo) colour[3]! *= Number(style.opacity);
      for (let at: Element | null = element; at; at = at.parentElement) {
        colour[3]! *= Number(getComputedStyle(at).opacity);
      }
      const [dark, light] = [luminance(over(colour, back)), luminance(back)].sort((a, b) => a - b);
      const ratio = (light! + 0.05) / (dark! + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        const rgb = (c: readonly number[]) => c.slice(0, 3).map(Math.round).join(",");
        low.add(`${ratio.toFixed(2)} ${rgb(colour)} on ${rgb(back)}: ${text.slice(0, 40)}`);
      }
    };

    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode.textContent!.trim();
      const element = texts.currentNode.parentElement!;
      // A textarea's text is its first value, not what it shows.
      if (text && !element.closest("script, style, option, textarea")) check(element, text);
    }
    const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      "textarea, input:not([type=radio], [type=checkbox], [type=hidden], [type=range], [type=file])",
    );
    for (const field of fields) {
      if (field.value) check(field, field.value);
      else if (field.placeholder) check(field, field.placeholder, "::placeholder");
    }
    return {
      theme: getComputedStyle(document.documentElement).colorScheme,
      read: count > 0,
      low: [...low],
    };
  });
}

type Theme = "light" | "dark";

/**
 * Waits for the page's data (no loading skeletons; the design system shows some for good) and for
 * what is still settling, such as a button being enabled, then expects every text to be readable.
 */
async function expectReadable(page: Page, theme: Theme, what: string) {
  if (!page.url().endsWith("/design-system")) {
    await expect(
      page.locator("[data-slot='skeleton'], [aria-busy='true']").filter({ visible: true }),
      what,
    ).toHaveCount(0);
  }
  await expect
    .poll(() => readTexts(page), { message: what, timeout: 3000 })
    .toEqual({ theme, read: true, low: [] });
}

for (const colorScheme of ["light", "dark"] satisfies Theme[]) {
  test.describe(`${colorScheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    });

    test("all text on a learner's pages is readable", async ({ page }) => {
      test.setTimeout(90_000);
      for (const path of [...PERSONAL, ...(await practise(page))]) {
        await page.goto(path);
        await expect(page.locator("h1").first(), path).toBeVisible();
        await expectReadable(page, colorScheme, path);
      }
    });

    test("so are the menus, dialogs and answers that open on them", async ({ page }) => {
      await practise(page);
      await page.goto("/practice");
      await page.getByRole("textbox").fill("wrongly");
      await page.keyboard.press("Enter");
      await expect(page.getByText("wrongly").first()).toBeVisible();
      await expectReadable(page, colorScheme, "a wrong answer");

      await page.goto("/writing/history");
      await page.getByRole("button", { name: /^Delete/ }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectReadable(page, colorScheme, "the delete dialog");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: /^Account menu/ }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expectReadable(page, colorScheme, "the account menu");
      await page.keyboard.press("Escape");

      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectReadable(page, colorScheme, "the command palette");
    });

    test.describe("signed out", () => {
      test.use({ storageState: { cookies: [], origins: [] } });

      test("all text on the public and account pages is readable", async ({ page }) => {
        test.setTimeout(90_000);
        for (const path of PUBLIC) {
          await page.goto(path);
          await expect(page.locator("h1").first(), path).toBeVisible();
          await expectReadable(page, colorScheme, path);
        }
        // A form that was refused: its errors, on their fields.
        await page.goto("/sign-in");
        await page.getByRole("button", { name: "Sign in" }).click();
        await expect(page.locator("[aria-invalid=true]").first()).toBeVisible();
        await expectReadable(page, colorScheme, "sign-in errors");
      });
    });
  });
}
