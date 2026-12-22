import type { Page } from "@playwright/test";

import { someIp } from "../learners";
import { expect, test } from "./fresh-learner";

/**
 * Every page, in a browser (P13.1–P13.5), for a learner with something on each: it loads with no
 * error and nothing refused by the Content-Security-Policy, never scrolls sideways from 390 to
 * 1440px, leads to no broken link, and shows where the keyboard is.
 */
// Every page load reads the session, which Better Auth limits to 100 a minute per address.
test.use({ extraHTTPHeaders: { "x-forwarded-for": someIp() } });

const WIDTHS = [390, 430, 768, 1024, 1280, 1440];

const PUBLIC = [
  "/",
  "/explore",
  "/explore?q=important",
  "/explore?q=xyzzyplugh",
  "/explore?topic=environment&page=2",
  "/language/significant",
  "/language/have-a-detrimental-effect-on",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/design-system",
  "/no-such-page",
];

const PERSONAL = [
  "/home",
  "/finder",
  "/finder?q=better+word+for+important",
  "/bank",
  "/practice",
  "/writing",
  "/writing/task-1",
  "/writing/task-2",
  "/writing/history",
  "/writing/task-3",
  "/speaking",
  "/speaking/part-1",
  "/speaking/part-2",
  "/speaking/part-3",
  "/speaking/history",
  "/progress",
  "/settings",
];

/** One saved meaning, one Writing attempt and one Speaking attempt; and their pages' paths. */
async function practise(page: Page): Promise<string[]> {
  const headers = { origin: new URL(test.info().project.use.baseURL!).origin };
  const saved = await page.request.put("/api/bank/saved/significant.notable", { headers });
  expect(saved.status()).toBe(200);

  const hrefOf = async (list: string, prefix: string) => {
    await page.goto(list);
    return (await page.locator(`main a[href^="${prefix}"]`).first().getAttribute("href"))!;
  };
  const prompt = await hrefOf("/writing/task-1", "/writing/prompts/");
  const question = await hrefOf("/speaking/part-2", "/speaking/questions/");
  const id = (href: string) => href.split("/").at(-1)!;

  const writing = await page.request.post("/api/writing/attempts", {
    headers,
    data: { promptId: id(prompt) },
  });
  expect(writing.status()).toBe(201);
  const speaking = await page.request.post("/api/speaking/attempts", {
    headers,
    data: { questionId: id(question), durationSeconds: 0, notes: "Speak more slowly." },
  });
  expect(speaking.status(), await speaking.text()).toBe(201);
  return [
    prompt,
    question,
    `/writing/attempts/${((await writing.json()) as { id: string }).id}`,
    `/speaking/attempts/${((await speaking.json()) as { id: string }).id}`,
  ];
}

/** Collects what the browser refuses or fails on. */
function watch(page: Page) {
  const problems: string[] = [];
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

async function checkLayout(page: Page, paths: string[]) {
  const links = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    // The design playground also shows a page header as a sample.
    if (path !== "/design-system") await expect(page.locator("h1"), path).toHaveCount(1);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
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
  const problems = watch(page);
  await checkLinks(page, await checkLayout(page, PUBLIC));
  expect(problems).toEqual([]);
});

test("a learner's pages load cleanly, fit every width and have no broken links", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  const own = await practise(page);
  await checkLinks(page, await checkLayout(page, [...PERSONAL, ...own]));
  expect(problems).toEqual([]);
});

test("the keyboard reaches every control, and each shows its focus", async ({ page }) => {
  test.setTimeout(120_000);
  const own = await practise(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/explore?q=important", "/sign-up", "/home", "/progress", ...own]) {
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
