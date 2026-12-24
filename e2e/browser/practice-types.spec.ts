import type { Page } from "@playwright/test";

import { withDatabase } from "../learners";
import { expect, test } from "./fresh-learner";

/**
 * Phase 15's exercise types and drills in a browser (P15.11), at 390px and by keyboard alone:
 * where focus goes, what is announced, and that nothing scrolls sideways. Each test's learner is
 * its own; time moves by making its cards due, never by waiting. Which answers are right is the
 * HTTP suite's concern (e2e/practice-types.e2e.ts); here the earlier reviews in a rotation are
 * answered over HTTP, and only the exercise under test through the page.
 */
test.use({ viewport: { width: 390, height: 844 } });

const NOTABLE = "significant.notable";
const ADAPT = "adapt-to.adjust";
const DISEASE = "disease.condition";

/** Saves a meaning and answers its first reviews over HTTP, then makes it due again. */
async function reach(
  page: Page,
  email: string,
  senseId: string,
  answers: [exerciseId: string, answer: string][],
  focus?: string,
) {
  const headers = { origin: new URL(test.info().project.use.baseURL!).origin };
  expect((await page.request.put(`/api/bank/saved/${senseId}`, { headers })).status()).toBe(200);
  for (const [i, [exerciseId, answer]] of answers.entries()) {
    await due(email);
    const response = await page.request.post("/api/review/answers", {
      headers,
      data: { senseId, exerciseId, expectedReviews: i, answer, focus },
    });
    expect(response.status(), exerciseId).toBe(200);
  }
  await due(email);
}

const due = (email: string) =>
  withDatabase(
    (sql) => sql`update review_cards set due_at = now() - interval '1 minute'
      where user_id = (select id from users where email = ${email})`,
  );

const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    return {
      tag: element?.tagName.toLowerCase(),
      text: element?.textContent?.trim() ?? "",
      value: (element as HTMLTextAreaElement | null)?.value,
    };
  });

async function noSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

/** The feedback, as it is announced. */
const feedback = (page: Page) => page.getByRole("status").filter({ hasText: /Correct|Not quite/ });

test("corrects a sentence by keyboard: the field has focus, the fix is announced", async ({
  page,
  learner,
}) => {
  await reach(page, learner.email, NOTABLE, [
    [`term:${NOTABLE}:ex1`, "significant"],
    [`mistake:${NOTABLE}:amount`, "b"],
  ]);
  await page.goto("/practice");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Correct the sentence");
  // The field starts with the sentence to correct, and has focus.
  await expect
    .poll(() => focused(page))
    .toMatchObject({
      tag: "textarea",
      value: "a significant amount of people",
    });
  await noSidewaysScroll(page);
  // Unchanged, Enter submits it: the authored mistake, with its fix announced.
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toContainText("Not quite");
  await expect(feedback(page)).toContainText(
    "Instead of a significant amount of people write a significant number of people",
  );
  await expect.poll(() => focused(page)).toMatchObject({ tag: "button", text: "Finish" });
  await noSidewaysScroll(page);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Session complete")).toBeVisible();
});

test("chooses the word and the more formal one with the number keys", async ({ page, learner }) => {
  await reach(page, learner.email, NOTABLE, [
    [`term:${NOTABLE}:ex1`, "significant"],
    [`mistake:${NOTABLE}:amount`, "b"],
    [`correction:${NOTABLE}:amount`, "a significant number of people"],
  ]);
  await page.goto("/practice");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Choose the word");
  // A choice has no field: its heading has focus, so the sentence is read first.
  await expect.poll(() => focused(page)).toMatchObject({ tag: "h1", text: "Choose the word" });
  await noSidewaysScroll(page);
  await page.keyboard.press("1");
  await expect(feedback(page)).toContainText("Correct");
  await expect.poll(() => focused(page)).toMatchObject({ tag: "button", text: "Finish" });
  await page.keyboard.press("Enter");
  await expect(page.getByText("Session complete")).toBeVisible();

  await due(learner.email);
  await page.goto("/practice");
  await expect(heading).toHaveText("Which is more formal?");
  await expect.poll(() => focused(page)).toMatchObject({ tag: "h1" });
  await noSidewaysScroll(page);
  // "big": not the more formal one; the announcement says which is.
  await page.keyboard.press("2");
  await expect(feedback(page)).toContainText("Not quite");
  await expect(feedback(page)).toContainText("significant");
  await noSidewaysScroll(page);
});

test("a preposition drill by keyboard: chosen from the links, answered with its focus", async ({
  page,
  learner,
}) => {
  await reach(
    page,
    learner.email,
    ADAPT,
    [
      [`preposition:${ADAPT}:ex1`, "to"],
      [`mistake:${ADAPT}:with`, "b"],
      [`correction:${ADAPT}:with`, "Students must adapt to a new culture."],
    ],
    "prepositions",
  );
  await page.goto("/practice");
  const links = page.getByRole("navigation", { name: "What to practise" });
  await expect(links.getByRole("link", { name: "All due" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Back from the exercise to the links, then into the drill: once the page has put focus on the
  // exercise's heading, so the keys start from there.
  await expect.poll(() => focused(page)).toMatchObject({ tag: "h1" });
  for (let i = 0; i < 8; i++) {
    if ((await focused(page)).text === "Prepositions") break;
    await page.keyboard.press("Shift+Tab");
  }
  expect(await focused(page)).toMatchObject({ tag: "a", text: "Prepositions" });
  expect(await page.evaluate(() => document.activeElement!.matches(":focus-visible"))).toBe(true);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/practice\?focus=prepositions$/);
  await expect(links.getByRole("link", { name: "Prepositions" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choose the preposition");
  await expect.poll(() => focused(page)).toMatchObject({ tag: "h1" });
  await noSidewaysScroll(page);

  const sent = page.waitForRequest("**/api/review/answers");
  await page.keyboard.press("1");
  expect((await sent).postDataJSON()).toMatchObject({
    exerciseId: `preposition_choice:${ADAPT}:ex1`,
    answer: "a",
    focus: "prepositions",
  });
  await expect(feedback(page)).toContainText("Correct");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Session complete")).toBeVisible();

  // Nothing of the drill is left: it says so, and when the next one is.
  await page.reload();
  await expect(page.getByText("No preposition practice is due right now")).toBeVisible();
  await expect(page.getByText(/The next one is in \d+ days?\./)).toBeVisible();
  await noSidewaysScroll(page);
});

test.describe("put the words in order (Phase 19), at 320px", () => {
  test.use({ viewport: { width: 320, height: 720 } });
  const RIGHT = ["increases", "the", "risk", "of"];

  const open = async (page: Page, email: string) => {
    await reach(page, email, DISEASE, [[`term:${DISEASE}:ex1`, "disease"]]);
    await page.goto("/practice");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Put the words in order");
    await expect.poll(() => focused(page)).toMatchObject({ tag: "h1" });
  };
  const bank = (page: Page) => page.getByRole("group", { name: "Words to place" });
  const sentence = (page: Page) => page.getByRole("group", { name: "Your sentence" });
  const soFar = (page: Page) => page.getByRole("log", { name: "Sentence so far" });
  /** The number key of each word, from the order the page shows them in. */
  const keys = async (page: Page) => {
    const shown = await bank(page)
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((b) => b.lastChild!.textContent));
    return RIGHT.map((word) => String(shown.indexOf(word) + 1));
  };

  test("by keyboard: placed, taken out, checked once complete", async ({ page, learner }) => {
    await open(page, learner.email);
    await noSidewaysScroll(page);
    const order = await keys(page);
    const check = page.getByRole("button", { name: "Check" });

    await page.keyboard.press(order[1]!);
    await page.keyboard.press(order[0]!);
    await expect(soFar(page)).toContainText("the increases …");
    await page.keyboard.press("Backspace");
    await page.keyboard.press(order[1]!);
    await expect(soFar(page)).toHaveText("");

    for (const key of order.slice(0, 3)) await page.keyboard.press(key);
    // Not complete: Enter does nothing.
    await page.keyboard.press("Enter");
    await expect(check).toBeDisabled();
    await page.keyboard.press(order[3]!);
    await expect(check).toBeEnabled();
    await noSidewaysScroll(page);
    await page.keyboard.press("Enter");
    await expect(feedback(page)).toContainText("Correct");
    await expect.poll(() => focused(page)).toMatchObject({ tag: "button", text: "Finish" });
    await page.keyboard.press("Enter");
    await expect(page.getByText("Session complete")).toBeVisible();
  });

  test("by touch: a word goes in and out, focus is kept, and a wrong order is explained", async ({
    page,
    learner,
  }) => {
    await open(page, learner.email);
    const word = (name: string) => bank(page).getByRole("button", { name });
    await word("increases").click();
    await expect(word("increases")).toHaveAttribute("aria-pressed", "true");
    await sentence(page).getByRole("button", { name: "Take out increases" }).click();
    await expect(word("increases")).toHaveAttribute("aria-pressed", "false");
    await expect(word("increases")).toBeFocused();
    // The same when a key takes out the word in the sentence that has focus.
    await word("increases").click();
    await sentence(page).getByRole("button", { name: "Take out increases" }).focus();
    await page.keyboard.press("Backspace");
    await expect(word("increases")).toHaveAttribute("aria-pressed", "false");
    await expect(word("increases")).toBeFocused();

    for (const name of ["the", "increases", "risk", "of"]) {
      await word(name).click();
    }
    await page.getByRole("button", { name: "Check" }).click();
    await expect(feedback(page)).toContainText("Not quite");
    await expect(feedback(page)).toContainText(
      "Instead of the increases risk of write increases the risk of",
    );
    await noSidewaysScroll(page);
  });
});
