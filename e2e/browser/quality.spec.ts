import type { Page } from "@playwright/test";

import { someIp } from "../learners";
import { expect, test } from "./fresh-learner";
import { PERSONAL, practise, PUBLIC, waitForData } from "./pages";

/**
 * Every page, in a browser (P13.1–P13.5), for a learner with something on each: it loads with no
 * error and nothing refused by the Content-Security-Policy, never scrolls sideways from 320 to
 * 1440px (DESIGN §5.4; the public pages signed out as well, P17.2), leads to no broken link, and
 * shows where the keyboard is.
 */
// Every page load reads the session, which Better Auth limits to 100 a minute per address.
test.use({ extraHTTPHeaders: { "x-forwarded-for": someIp() } });

const WIDTHS = [320, 390, 430, 768, 1024, 1280, 1440];
/** Windows and macOS have Verdana, Linux has DejaVu Sans: about the same width. */
const WIDE_FONT = `* { font-family: Verdana, "DejaVu Sans" !important; }`;

/**
 * Collects what the browser refuses or fails on. A refusal the page's code catches, such as a test
 * for `eval`, logs no error, so violations of the policy are listened for as well (P18.1).
 */
async function watch(page: Page) {
  const problems: string[] = [];
  await page.exposeFunction("reportViolation", (violation: string) => problems.push(violation));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const { reportViolation } = window as unknown as {
        reportViolation: (violation: string) => void;
      };
      reportViolation(
        `${location.pathname}: ${event.effectiveDirective} refused ${event.blockedURI} (${event.sourceFile}:${event.lineNumber})`,
      );
    });
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = `${message.text()} ${message.location().url}`;
    // Vercel serves its analytics script only on Vercel, and a 404 page answers 404.
    if (text.includes("/_vercel/insights/")) return;
    if (/status of 404.*(no-such-page|task-3)/.test(text)) return;
    problems.push(`${new URL(page.url()).pathname}: ${text}`);
  });
  return problems;
}

/**
 * How far the page reaches past the viewport, and the element that reaches furthest. Elements
 * inside a container that scrolls or clips on its own (a wide table, DESIGN §5.4) don't count.
 */
function overflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const over = Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
    let widest: { name: string; right: number } | null = null;
    for (const element of document.body.querySelectorAll("*")) {
      const right = element.getBoundingClientRect().right;
      if (right <= root.clientWidth + 0.5 || (widest && right < widest.right)) continue;
      let contained = false;
      for (
        let node = element.parentElement;
        node && node !== document.body;
        node = node.parentElement
      ) {
        if (getComputedStyle(node).overflowX !== "visible") contained = true;
      }
      if (contained) continue;
      const classes = [...element.classList]
        .slice(0, 3)
        .map((name) => `.${name}`)
        .join("");
      const id = element.id ? `#${element.id}` : "";
      const text = (element.textContent ?? "").trim().slice(0, 40);
      widest = {
        name: `${element.tagName.toLowerCase()}${id}${classes} “${text}”`,
        right: Math.round(right),
      };
    }
    return { over, widest };
  });
}

async function checkLayout(page: Page, paths: string[]) {
  const links = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    // The design playground also shows a page header as a sample.
    if (path !== "/design-system") await expect(page.locator("h1"), path).toHaveCount(1);
    await waitForData(page, path);
    const fits = async (width: number, font = "") => {
      await page.setViewportSize({ width, height: 900 });
      const { over, widest } = await overflow(page);
      const where = widest ? `: ${widest.name} reaches ${widest.right}px` : "";
      expect.soft(over, `${path} at ${width}px${font}${where}`).toBeLessThanOrEqual(0);
    };
    for (const width of WIDTHS) await fits(width);
    // Until Inter arrives, a device without Arial shows the page in a wider font of its own.
    const wide = await page.addStyleTag({ content: WIDE_FONT });
    await fits(WIDTHS[0]!, " in a wide fallback font");
    await wide.evaluate((style) => (style as HTMLStyleElement).remove());
    for (const href of await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) {
      links.add(href.split("#")[0]!);
    }
  }
  return links;
}

/** One link of each kind is enough where a list has hundreds: every language page is one route. */
async function checkLinks(page: Page, links: Set<string>) {
  const perKind = new Map<string, number>();
  for (const href of links) {
    const kind = href.replace(/^(\/(?:language|writing\/prompts|speaking\/questions)\/).*/, "$1");
    const seen = perKind.get(kind) ?? 0;
    if (seen >= 5) continue;
    perKind.set(kind, seen + 1);
    const response = await page.request.get(href);
    expect(response.status(), href).toBeLessThan(400);
  }
}

test("public pages load cleanly, fit every width and have no broken links", async ({ page }) => {
  test.setTimeout(90_000);
  const problems = await watch(page);
  await checkLinks(page, await checkLayout(page, PUBLIC));
  expect(problems).toEqual([]);
});

test.describe("signed out", () => {
  // The run above is signed in; visitors see other header buttons (Sign in, Get started).
  test.use({ storageState: { cookies: [], origins: [] } });

  test("public and account pages fit every width signed out", async ({ page }) => {
    test.setTimeout(90_000);
    const problems = await watch(page);
    await checkLayout(page, PUBLIC);
    expect(problems).toEqual([]);
  });
});

test("a learner's pages load cleanly, fit every width and have no broken links", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const problems = await watch(page);
  const own = await practise(page);
  await checkLinks(page, await checkLayout(page, [...PERSONAL, ...own]));
  expect(problems).toEqual([]);
});

test("the keyboard reaches every control, and each shows its focus", async ({ page }) => {
  test.setTimeout(120_000);
  const own = await practise(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of [
    "/",
    "/explore?q=important",
    "/sign-up",
    "/home",
    "/progress",
    "/writing/task-2?type=opinion&topic=work",
    ...own,
  ]) {
    await page.goto(path);
    const reachable = await page
      .locator(
        "a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex='0']",
      )
      .evaluateAll(
        (all) =>
          all.filter(
            (el) =>
              el.checkVisibility({ visibilityProperty: true }) &&
              (el as HTMLElement).tabIndex >= 0 &&
              !el.closest("[inert], [aria-hidden='true']"),
          ).length,
      );
    const focused = new Set<string>();
    for (let i = 0; i < reachable + 5; i++) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        // Its focus shows if it, or a card drawn around it, looks different from without focus.
        const look = () => {
          let styles = "";
          for (
            let node: Element | null = el, i = 0;
            node && i < 10;
            node = node.parentElement, i++
          ) {
            const { outline, boxShadow, borderColor, backgroundColor } = getComputedStyle(node);
            styles += [outline, boxShadow, borderColor, backgroundColor].join();
          }
          return styles;
        };
        const focused = look();
        el.blur();
        const shows = look() !== focused;
        el.focus({ focusVisible: true } as FocusOptions);
        return {
          key: String([...document.querySelectorAll("*")].indexOf(el)),
          name: `${el.tagName} ${(el.getAttribute("aria-label") ?? el.innerText).slice(0, 40)}`,
          shows,
        };
      });
      if (!at) continue;
      expect(at.shows, `${path}: ${at.name}`).toBe(true);
      focused.add(at.key);
    }
    // Groups (radios, toolbars) are one stop, so a few controls fewer is right.
    expect(focused.size, path).toBeGreaterThanOrEqual(Math.floor(reachable * 0.8));
  }
});
