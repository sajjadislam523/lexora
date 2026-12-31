import { TEST_SITTING } from "../test-passages";

import { expect, test } from "./fresh-learner";

/**
 * A full practice as only a browser can prove it (P35.3), at 320px: the clock and the three passages
 * stay in reach, answers survive changing passages and a reload, the clock doesn't start again, and
 * handing in marks all three at once.
 */
test.use({ viewport: { width: 320, height: 700 } });

const START = `/reading/tests/${TEST_SITTING.id}`;

test("takes three passages in one sitting and hands them in together", async ({ page }) => {
  await page.goto("/reading");
  await expect(page.getByText(TEST_SITTING.passages[0]!.title)).toHaveCount(0);
  await page.getByRole("link", { name: TEST_SITTING.title }).click();
  await page.getByRole("button", { name: "Start the 60 minutes" }).click();
  await page.waitForURL("**/reading/sittings/*");

  const clock = page.getByRole("group", { name: "Time left" });
  const passages = page.getByRole("group", { name: "Passages" });
  const questions = page.getByRole("tab", { name: "Questions" });
  await expect(clock).toContainText(/59:|60:00/);
  await expect(page.getByRole("heading", { name: "Passage 1: E2E part 1" })).toBeVisible();
  const box = (await clock.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(304);
  const sideways = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await sideways()).toBeLessThanOrEqual(0);

  await questions.click();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await page.getByRole("textbox").fill("blue");

  // By keyboard to the second passage, whose questions have the same IDs.
  await passages.getByRole("button", { name: /^Passage 2/ }).focus();
  await page.keyboard.press("Enter");
  await expect(passages.getByRole("button", { name: /^Passage 2/ })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Passage 2: E2E part 2" })).toBeInViewport();
  await expect(clock).toBeInViewport();
  await questions.click();
  await expect(page.getByRole("heading", { name: "Questions 4–4" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue("");
  await page.getByRole("textbox").fill("green");
  await page.getByRole("button", { name: "Go to passage 3" }).click();
  await questions.click();
  await expect(page.getByRole("heading", { name: "Questions 7–9" })).toBeVisible();
  await page.getByRole("combobox", { name: /Paragraph A/ }).selectOption("ii");
  await page.getByRole("button", { name: "Read paragraph B" }).click();
  await expect(page.getByText("E2E storms closed the road twice.")).toBeInViewport();
  expect(await sideways()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Back to question 8" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // The clock is the server's: a reload doesn't turn it back, and the test's page offers no second start.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(clock).toContainText("59:");
  await passages.getByRole("button", { name: /^Passage 1, 2 of 3 answered/ }).click();
  await questions.click();
  await expect(page.getByRole("textbox")).toHaveValue("blue");
  await page.goto(START);
  await page.getByRole("link", { name: "Continue your practice" }).click();
  await questions.click();

  await page.getByRole("button", { name: "Hand in" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("10 of 14 questions are empty.");
  await dialog.getByRole("button", { name: "Hand in" }).click();
  await expect(page.getByRole("heading", { name: "3 of 14 correct" })).toBeFocused();
  await expect(page.getByText("You handed in after 1 minute, within the time.")).toBeVisible();
  await expect(page.getByText("Matching headings")).toBeVisible();
  expect(await sideways()).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: "Passage 3: E2E part 3" }).click();
  await expect(page.getByRole("heading", { name: "1 of 8 correct" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Questions 7–9" })).toBeVisible();
  await expect(page.getByRole("button", { name: /again/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Your full practice" }).click();
  await expect(page.getByRole("heading", { name: "3 of 14 correct" })).toBeVisible();

  // One row, not three, and deleted as one.
  await page.goto("/reading/history");
  await expect(page.getByText(/^3 of 14 correct · Checked/)).toBeVisible();
  await page.getByRole("button", { name: /^Delete “E2E full practice”/ }).click();
  await dialog.getByRole("button", { name: "Delete attempt" }).click();
  await expect(page.getByText("No attempts yet")).toBeVisible();
});

test("locks nothing when the time is up", async ({ page }) => {
  await page.clock.install();
  await page.goto(START);
  await page.getByRole("button", { name: "Start the 60 minutes" }).click();
  await page.waitForURL("**/reading/sittings/*");
  const clock = page.getByRole("group", { name: "Time left" });
  await page.clock.runFor(1000);
  await page.clock.fastForward("50:30");
  await expect(clock.getByRole("status")).toHaveText("10 minutes left");
  await page.clock.fastForward("10:00");
  await expect(clock.getByText("Time’s up", { exact: true })).toBeVisible();
  await expect(clock.getByRole("status")).toHaveText(/Nothing is locked/);
  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByText(/The 60 minutes are over/)).toBeVisible();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await page.clock.runFor(5000);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hand in" })).toBeEnabled();
});
