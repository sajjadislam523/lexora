import { NEWER_PASSAGE, TEST_PASSAGE } from "../test-passages";

import { expect, test } from "./fresh-learner";

/**
 * The Reading journey only a browser can prove (P31.5), on a phone's width: answers save themselves
 * and survive a reload, the timer runs while reading and answering and its time shows with the score
 * (P33.4), checking asks first and moves the focus to the score, the evidence is shown
 * in the passage with the way back, a useful expression can be saved to the bank, and a deleted attempt is gone.
 */
test.use({ viewport: { width: 375, height: 700 } });

test("reads, answers, checks, follows the evidence and deletes", async ({ page }) => {
  await page.clock.install();
  await page.goto(`/reading/passages/${TEST_PASSAGE.id}`);
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  await expect(page.getByText(TEST_PASSAGE.text)).toBeVisible();

  // Never by itself: the learner starts it.
  const timer = page.getByRole("group", { name: "Reading timer" });
  await expect(timer.getByRole("combobox")).toHaveValue(String(TEST_PASSAGE.minutes));
  await timer.getByRole("button", { name: "Start timer" }).click();
  await expect(timer.getByRole("button", { name: "Pause" })).toBeFocused();
  await page.clock.fastForward("03:00");

  const questions = page.getByRole("tab", { name: "Questions" });
  await questions.click();
  await expect(page.getByText(TEST_PASSAGE.text)).toBeHidden();
  await expect(timer).toBeInViewport();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await page.getByRole("textbox").fill("Blue");
  await expect(page.getByText("2 of 3 answered")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await questions.click();
  await expect(page.getByRole("textbox")).toHaveValue("Blue");
  await expect(page.getByRole("radio", { name: "True", exact: true })).toBeChecked();

  // Asks first, names what is empty, and can be left.
  await page.getByRole("button", { name: "Check answers" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Question 2 is empty.");
  await expect(dialog.getByRole("button", { name: "Keep working" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Check answers" }).click();
  await dialog.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByRole("heading", { name: "2 of 3 correct" })).toBeFocused();
  // The time before the reload counts, though the timer itself ended with it.
  await expect(page.getByText(/^Timed for 3 minutes · Checked/)).toBeVisible();
  await expect(timer).toHaveCount(0);

  const show = page.getByRole("button", { name: "Show in the passage for question 2" });
  await show.click();
  await expect(page.locator("mark:focus")).toContainText(TEST_PASSAGE.evidence[1]!);
  await page.getByRole("button", { name: "Back to question 2" }).click();
  await expect(show).toBeFocused();

  // The passage's useful expressions (P32.3): reached from the score, shown in place, and saved.
  await page.getByRole("link", { name: "Useful expressions from this passage" }).click();
  await expect(page.getByRole("heading", { name: "Useful expressions" })).toBeInViewport();
  const showExpression = page.getByRole("button", { name: "Show in the passage for “rely on”" });
  await showExpression.click();
  await expect(page.locator("mark:focus")).toContainText(TEST_PASSAGE.expression.phrase);
  await page.getByRole("button", { name: "Back to “rely on”" }).click();
  await expect(showExpression).toBeFocused();
  await page.getByRole("button", { name: "Save “rely on” to your language bank" }).click();
  await expect(page.getByRole("button", { name: /^Saved — remove “rely on”/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Saved — remove “rely on”/ })).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
  await page.goto("/bank");
  await expect(page.getByRole("link", { name: "rely on" }).first()).toBeVisible();

  await page.goto("/reading/history");
  await expect(
    page.getByText("2 of 3 correct · Timed for 3 minutes · Checked less than a day ago"),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Delete “E2E passage/ }).click();
  await dialog.getByRole("button", { name: "Delete attempt" }).click();
  await expect(page.getByText("No attempts yet")).toBeVisible();
});

test("submits nothing when the time is up", async ({ page }) => {
  await page.clock.install();
  await page.goto(`/reading/passages/${TEST_PASSAGE.id}`);
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  const timer = page.getByRole("group", { name: "Reading timer" });
  await timer.getByRole("combobox").selectOption("5");
  await timer.getByRole("button", { name: "Start timer" }).click();
  await page.clock.fastForward("06:00");
  await expect(timer.getByText("Time’s up", { exact: true })).toBeVisible();
  await expect(timer.getByRole("status")).toHaveText(/Nothing is submitted/);

  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check answers" })).toBeEnabled();
});

test("fits the switch and the timer beside each other at 360px", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto(`/reading/passages/${TEST_PASSAGE.id}`);
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  const timer = page.getByRole("group", { name: "Reading timer" });
  const passage = page.getByRole("tab", { name: "Passage" });
  const questions = page.getByRole("tab", { name: "Questions" });
  const besideEachOther = async () => {
    const [first, second, clock] = await Promise.all(
      [passage, questions, timer].map(async (part) => (await part.boundingBox())!),
    );
    expect(first!.x).toBeGreaterThanOrEqual(16);
    expect(second!.x + second!.width).toBeLessThanOrEqual(clock!.x);
    expect(clock!.x + clock!.width).toBeLessThanOrEqual(344);
  };
  await besideEachOther();
  await timer.getByRole("button", { name: "Start timer" }).click();
  await besideEachOther();
  await page.clock.fastForward("21:00");
  await expect(timer.getByText("Time’s up", { exact: true })).toBeVisible();
  await besideEachOther();
});

test("ends the page below the panes on a desktop, with the timer in view", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 480 });
  await page.goto(`/reading/passages/${TEST_PASSAGE.id}`);
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  const panes = page.getByRole("tabpanel");
  await expect(panes).toHaveCount(2);
  // Text for screen readers inside a pane once made the page thousands of pixels longer.
  const below = await panes.first().evaluate((pane) => {
    const bottom = pane.getBoundingClientRect().bottom + window.scrollY;
    return document.documentElement.scrollHeight - bottom;
  });
  expect(below).toBeLessThanOrEqual(64);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.getByRole("group", { name: "Reading timer" })).toBeInViewport();
});

test("answers the types of Phase 34 at 320px, and finds a paragraph and the way back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/reading/passages/${NEWER_PASSAGE.id}`);
  await expect(page.getByText(/An opinion piece/)).toBeVisible();
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  const questions = page.getByRole("tab", { name: "Questions" });
  await questions.click();
  await expect(page.getByText("List of headings")).toBeVisible();

  // To the paragraph a question names, by keyboard, and back to the same question.
  const read = page.getByRole("button", { name: "Read paragraph B" });
  await read.focus();
  await page.keyboard.press("Enter");
  const paragraph = page.locator("#paragraph-b");
  await expect(paragraph).toBeFocused();
  await expect(paragraph).toContainText(NEWER_PASSAGE.paragraphs[1]!);
  await expect(paragraph).toBeInViewport();
  const bar = (await page.getByRole("tablist").locator("xpath=..").boundingBox())!;
  expect((await paragraph.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  await page.getByRole("button", { name: "Back to question 2" }).click();
  await expect(read).toBeFocused();

  await page.getByRole("combobox", { name: /Paragraph A$/ }).selectOption("ii");
  await page.getByRole("combobox", { name: /Paragraph B$/ }).selectOption("i");
  await page.getByRole("combobox", { name: /Paragraph C$/ }).selectOption("v");
  await page.getByRole("combobox", { name: /what the boats carried/ }).selectOption("a");
  await page.getByRole("radio", { name: "No", exact: true }).check();
  await page.getByRole("textbox", { name: /^Question 6: Boats brought blank/ }).fill("Grey stone");
  await page.getByRole("textbox", { name: /^Question 7: Storms closed the blank/ }).fill("road");
  await expect(page.getByText("7 of 8 answered")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const sideways = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await sideways()).toBe(0);

  await page.reload();
  await questions.click();
  await expect(page.getByRole("combobox", { name: /Paragraph B$/ })).toHaveValue("i");
  await expect(page.getByRole("textbox", { name: /^Question 7/ })).toHaveValue("road");
  // An answer can be taken back.
  await page.getByRole("combobox", { name: /what the boats carried/ }).selectOption("");
  await expect(page.getByText("6 of 8 answered")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(await page.content()).not.toContain(NEWER_PASSAGE.reason);

  await page.getByRole("button", { name: "Check answers" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Questions 4 and 8 are empty.");
  await dialog.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByRole("heading", { name: "5 of 8 correct" })).toBeFocused();
  await expect(page.getByText("iv: A new use").last()).toBeVisible();
  expect(await sideways()).toBe(0);
  await page.getByRole("button", { name: "Show in the passage for question 2" }).click();
  await expect(page.locator("mark:focus")).toContainText("storms closed the road");
});
