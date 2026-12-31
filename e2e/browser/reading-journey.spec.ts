import { TEST_PASSAGE } from "../test-passages";

import { expect, test } from "./fresh-learner";

/**
 * The Reading journey only a browser can prove (P31.5), on a phone's width: answers save themselves
 * and survive a reload, checking asks first and moves the focus to the score, the evidence is shown
 * in the passage with the way back, a useful expression can be saved to the bank, and a deleted attempt is gone.
 */
test.use({ viewport: { width: 375, height: 700 } });

test("reads, answers, checks, follows the evidence and deletes", async ({ page }) => {
  await page.goto(`/reading/passages/${TEST_PASSAGE.id}`);
  await page.getByRole("button", { name: "Start an attempt" }).click();
  await page.waitForURL("**/reading/attempts/*");
  await expect(page.getByText(TEST_PASSAGE.text)).toBeVisible();

  const questions = page.getByRole("tab", { name: "Questions" });
  await questions.click();
  await expect(page.getByText(TEST_PASSAGE.text)).toBeHidden();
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
  await expect(page.getByText("2 of 3 correct · Checked less than a day ago")).toBeVisible();
  await page.getByRole("button", { name: /^Delete “E2E passage/ }).click();
  await dialog.getByRole("button", { name: "Delete attempt" }).click();
  await expect(page.getByText("No attempts yet")).toBeVisible();
});
