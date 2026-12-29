import { expect, type Page, test } from "@playwright/test";

import { TEST_PASSAGE } from "../test-passages";

/** Every kind of page, for the checks that go through them all (quality and contrast). */
export const PUBLIC = [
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

export const PERSONAL = [
  "/home",
  "/finder",
  "/finder?q=better+word+for+important",
  "/bank",
  "/practice",
  "/writing",
  "/writing/task-1",
  "/writing/task-2",
  "/writing/task-2?type=opinion&topic=work",
  "/writing/history",
  "/writing/task-3",
  "/speaking",
  "/speaking/part-1",
  "/speaking/part-2",
  "/speaking/part-3",
  "/speaking/history",
  "/reading",
  "/reading/history",
  "/progress",
  "/settings",
];

/**
 * Waits for the page's data: no loading skeleton or busy region is left on screen. The design
 * system shows some for good, so it is skipped there.
 */
export async function waitForData(page: Page, what: string) {
  if (page.url().endsWith("/design-system")) return;
  await expect(
    page.locator("[data-slot='skeleton'], [aria-busy='true']").filter({ visible: true }),
    what,
  ).toHaveCount(0);
}

/**
 * One saved meaning, one Writing and one Speaking attempt, and an open and a checked Reading attempt;
 * and their pages' paths.
 */
export async function practise(page: Page): Promise<string[]> {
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
  const reading = async (check: boolean) => {
    const started = await page.request.post("/api/reading/attempts", {
      headers,
      data: { passageId: TEST_PASSAGE.id },
    });
    expect(started.status()).toBe(201);
    const path = `/reading/attempts/${((await started.json()) as { id: string }).id}`;
    if (!check) return path;
    const answers = { lamp: "true", door: "a green one" };
    const saved = await page.request.patch(`/api${path}`, {
      headers,
      data: { answers, revision: 0 },
    });
    expect(saved.status()).toBe(200);
    const checked = await page.request.post(`/api${path}/check`, {
      headers,
      data: { revision: 1 },
    });
    expect(checked.status()).toBe(200);
    return path;
  };
  return [
    `/reading/passages/${TEST_PASSAGE.id}`,
    await reading(true),
    await reading(false),
    prompt,
    question,
    `/writing/attempts/${((await writing.json()) as { id: string }).id}`,
    `/speaking/attempts/${((await speaking.json()) as { id: string }).id}`,
  ];
}
