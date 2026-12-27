import type { Dialog, Page, Route } from "@playwright/test";

import { TEST_PROMPTS } from "../test-prompts";

import { expect, test } from "./fresh-learner";

/**
 * The Writing journeys only a browser can prove (P9.12b), on the shared test prompts, each as a
 * learner of its own (fresh-learner.ts):
 *
 * 1. Autosave survives a reload; text typed just before a link is clicked is still sent, and Back
 *    shows it; cancelling the browser's question while signing out keeps the text and the control.
 * 2. A slow older save never replaces newer text; a save whose answer was lost is sent again as it
 *    was, and when it works while _Try now_ has the focus, the focus goes back to the field.
 * 3. Starting, pausing and running out the timer never loses the draft or stops saving.
 * 4. Pressing the start button twice starts one attempt, Back offers to continue it, and a failed
 *    start gives the button the focus back.
 * 5. The word count follows typing, crossing the minimum is announced once (never for a draft
 *    already over it), the spell check choice survives a reload, and leaving unsaved text asks.
 * 6. The writing check finds a common mistake by keyboard at 320px, selects it in the draft without
 *    changing it, and dismisses it (Phase 21).
 * 7. Finished answers to one prompt are compared, and never while the learner writes (Phase 24).
 *
 * Requests are held, failed or lost with `page.route`, and the timer and the announcement's pause
 * run on `page.clock`, so nothing waits on a fixed sleep. Each held request is released within a
 * few seconds: a save with no answer after 15 s counts as failed. Requests per learner and minute:
 * at most one start of 20, and at most 8 saves of 60.
 */

type SaveBody = { draft: string; revision: number; elapsedSeconds?: number };

/** Starts an attempt over HTTP as the page's learner and returns its path. */
async function startAttempt(page: Page, promptId: string) {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const response = await page.request.post("/api/writing/attempts", {
    data: { promptId },
    headers: { origin },
  });
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  return `/writing/attempts/${id}`;
}

/** Opens an attempt and waits until its field takes typing. */
async function openEditor(page: Page, path: string) {
  await page.goto(path);
  const editor = {
    field: page.getByRole("textbox", { name: "Your answer" }),
    saveLine: page.locator('[data-slot="save-status"]'),
    wordCount: page.locator('[data-slot="word-count"]'),
  };
  // Read-only until the page has hydrated.
  await expect(editor.field).toBeEditable();
  return editor;
}

/**
 * Every save the page sends, in order, and a queue of what happens to the next ones: by default
 * they pass; `hold` keeps one until it is released; `lose` lets the server save it but answers 503,
 * as if the answer never came back.
 */
async function routeSaves(page: Page) {
  const bodies: SaveBody[] = [];
  const next: ((route: Route) => Promise<void>)[] = [];
  await page.route("**/api/writing/attempts/*", async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    bodies.push(route.request().postDataJSON() as SaveBody);
    const act = next.shift();
    if (act) await act(route);
    else await route.continue();
  });
  return {
    bodies,
    hold() {
      let release!: () => void;
      let reached!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      const held = new Promise<void>((resolve) => (reached = resolve));
      next.push(async (route) => {
        reached();
        await gate;
        await route.continue();
      });
      return { held, release };
    },
    lose() {
      const statuses: number[] = [];
      next.push(async (route) => {
        const response = await route.fetch();
        statuses.push(response.status());
        await route.fulfill({ status: 503, json: { error: "unavailable" } });
      });
      return statuses;
    },
  };
}

/** Records each dialog's type, and stays or leaves as `answer` says at the time. */
function recordDialogs(page: Page) {
  const record = { types: [] as string[], answer: "stay" as "stay" | "leave" };
  page.on("dialog", (dialog: Dialog) => {
    record.types.push(dialog.type());
    void (record.answer === "stay" ? dialog.dismiss() : dialog.accept());
  });
  return record;
}

/** Keeps every message a status or alert region shows in this document, in order. */
async function recordAnnouncements(page: Page) {
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    const shown = new WeakMap<Element, string>();
    new MutationObserver(() => {
      for (const region of document.querySelectorAll("[role=status],[role=alert]")) {
        const text = region.textContent?.trim() ?? "";
        if (text && shown.get(region) !== text) said.push(text);
        shown.set(region, text);
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
async function minimumAnnouncements(page: Page) {
  const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  return said.filter((message) => message.includes("minimum"));
}

/** A history row, found by its prompt's title. */
function historyRow(page: Page, title: string) {
  return page.getByRole("main").getByRole("listitem").filter({ hasText: title });
}

test("keeps the text across a reload, a link clicked right after typing and Back, and after a cancelled sign-out", async ({
  page,
}) => {
  const dialogs = recordDialogs(page);
  const saves = await routeSaves(page);
  const path = await startAttempt(page, TEST_PROMPTS.task2.id);
  const { field, saveLine } = await openEditor(page, path);
  await expect(saveLine).toHaveText("Saves as you write");

  // Saved after typing pauses, with the field still focused, then reloaded.
  const first = "People who work from home save time.";
  await field.fill(first);
  await expect(saveLine).toHaveText("Saved");
  await page.reload();
  await expect(field).toHaveValue(first);
  await expect(saveLine).toHaveText("Saved");

  // A link clicked straight after typing: leaving the field sends the text.
  const second = `${first} They also lose contact with colleagues.`;
  const leaving = saves.hold();
  await field.fill(second);
  await page.getByRole("main").getByRole("link", { name: "Writing Lab", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Writing Lab" })).toBeVisible();
  await leaving.held;
  expect(saves.bodies.at(-1)?.draft).toBe(second);

  // Back, while the server still holds the older text: the page shows the newer one.
  await page.goBack();
  await expect(field).toHaveValue(second);
  await expect(saveLine).toHaveText("Saving…");
  leaving.release();
  await expect(saveLine).toHaveText("Saved");
  await page.reload();
  await expect(field).toHaveValue(second);
  expect(dialogs.types).toEqual([]);

  // Signing out with unsaved text: the browser asks, and the learner stays.
  const late = saves.hold();
  await expect(field).toBeEditable();
  await field.click();
  await field.press("Control+End");
  await field.pressSequentially(" More.");
  const third = `${second} More.`;
  const menu = page.getByRole("button", { name: "Account menu for E2E Browser Writer" });
  await menu.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect.poll(() => dialogs.types).toEqual(["beforeunload"]);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(field).toHaveValue(third);
  // Usable again once the browser has had time to leave.
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await menu.click();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeEnabled();
  // An open menu hides the rest of the page from assistive technology, and from role queries.
  await page.keyboard.press("Escape");

  // The session ended before the question, so the held save can't land, and the text stays.
  late.release();
  await expect(page.getByRole("alert").filter({ hasText: "Your session ended" })).toBeVisible();
  await expect(saveLine).toHaveText("Save failed");
  await expect(field).toHaveValue(third);

  // Signing out again, and leaving this time.
  dialogs.answer = "leave";
  await menu.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in\?reason=signed-out$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await expect(page.getByText("You’ve signed out")).toBeVisible();
  expect(dialogs.types).toEqual(["beforeunload", "beforeunload"]);
});

test("never lets a slow older save overwrite newer text, and repeats a save whose answer was lost", async ({
  page,
}) => {
  const saves = await routeSaves(page);
  const path = await startAttempt(page, TEST_PROMPTS.task2.id);
  const { field, saveLine } = await openEditor(page, path);
  const conflict = page.getByRole("alert").filter({ hasText: "A newer version was saved" });

  // The race: the newer text waits for the older save's answer, then goes with its revision.
  const older = "Working from home suits some people.";
  const newer = `${older} Others need an office.`;
  const slow = saves.hold();
  await field.fill(older);
  await field.blur();
  await slow.held;
  await field.fill(newer);
  await field.blur();
  await expect(saveLine).toHaveText("Saving…");
  await expect(field).toHaveValue(newer);
  slow.release();
  await expect(saveLine).toHaveText("Saved");
  await expect(field).toHaveValue(newer);
  expect(saves.bodies).toMatchObject([
    { draft: older, revision: 0 },
    { draft: newer, revision: 1 },
  ]);
  await expect(conflict).toHaveCount(0);

  // A save the server took but whose answer was lost: it goes again exactly as it was.
  const lost = `${newer} Both views have merit.`;
  const statuses = saves.lose();
  const repeat = saves.hold();
  await field.fill(lost);
  await field.blur();
  await expect(saveLine).toContainText("Save failed. Trying again…");
  const tryNow = page.getByRole("button", { name: "Try now" });
  await expect(tryNow).toBeVisible();
  expect(statuses).toEqual([200]);
  await field.focus();
  await page.keyboard.press("Tab");
  await expect(tryNow).toBeFocused();
  await repeat.held;
  repeat.release();
  // It worked while _Try now_ had the focus: the focus goes back to the field.
  await expect(field).toBeFocused();
  await expect(saveLine).toHaveText("Saved");
  await expect(tryNow).toHaveCount(0);
  await expect(page.getByText("Saving works again.")).toBeAttached();
  const sent = saves.bodies.filter((body) => body.draft === lost);
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[0]).toMatchObject({ revision: 2 });

  // Saving goes on from the revision the repeat returned.
  const last = `${lost} In the end it depends on the job.`;
  await field.fill(last);
  await field.blur();
  await expect(saveLine).toHaveText("Saved");
  await expect(conflict).toHaveCount(0);
  expect(saves.bodies.at(-1)).toMatchObject({ draft: last, revision: 3 });
  await page.reload();
  await expect(field).toHaveValue(last);

  await page.goto("/writing/history");
  await expect(historyRow(page, TEST_PROMPTS.task2.title)).toContainText("Not timed");
});

test("runs, pauses and runs out the timer without losing the draft", async ({ page }) => {
  await page.clock.install();
  const path = await startAttempt(page, TEST_PROMPTS.task1.id);
  const { field, saveLine } = await openEditor(page, path);
  // From here the timer moves only when the test moves the clock.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  const timer = page.getByRole("group", { name: "Writing timer" });

  const before = "The graph shows clinic waits.";
  await field.fill(before);
  await field.blur();
  await expect(saveLine).toHaveText("Saved");
  await page.getByLabel("Timer length").selectOption("5");
  await timer.getByRole("button", { name: "Start timer" }).click();
  await expect(timer).toContainText("5:00");
  await expect(timer.getByRole("button", { name: "Pause" })).toBeVisible();

  await page.clock.fastForward("02:00");
  await expect(timer).toContainText("3:00");
  const during = `${before} Waits fell by more than half.`;
  await field.fill(during);
  await field.blur();
  await expect(saveLine).toHaveText("Saved");

  // Paused time doesn't count.
  await timer.getByRole("button", { name: "Pause" }).click();
  await expect(timer).toContainText("Paused");
  await expect(timer).toContainText("3:00");
  await page.clock.fastForward("10:00");
  await expect(timer).toContainText("3:00");
  await timer.getByRole("button", { name: "Resume" }).click();
  await page.clock.fastForward("03:00");
  await expect(timer).toContainText("Time’s up");
  await expect(timer.getByRole("button", { name: "Start again" })).toBeVisible();
  await expect(timer.getByRole("button", { name: "Reset" })).toBeVisible();
  await expect(timer.getByRole("status")).toHaveText(
    "Time’s up. Your answer stays here and keeps saving.",
  );

  // The draft stays, and saving goes on.
  await expect(field).toHaveValue(during);
  await expect(field).toBeEditable();
  await expect(saveLine).toHaveText("Saved");
  const after = `${during} After time.`;
  await field.fill(after);
  await field.blur();
  await expect(saveLine).toHaveText("Saved");

  // The timer lives in the page only; the time it ran is stored with the attempt.
  await page.clock.resume();
  await page.reload();
  await expect(field).toHaveValue(after);
  await expect(timer.getByRole("button", { name: "Start timer" })).toBeVisible();
  await expect(page.getByLabel("Timer length")).toHaveValue(
    String(TEST_PROMPTS.task1.suggestedMinutes),
  );
  await page.goto("/writing/history");
  await expect(historyRow(page, TEST_PROMPTS.task1.title)).toContainText("Timed for 5 minutes");
});

test("starts one attempt for a double press, offers it on Back, and gives the focus back after a failed start", async ({
  page,
}) => {
  let posts = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/writing/attempts", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts += 1;
    if (posts === 1) return route.abort();
    await gate;
    await route.continue();
  });

  await page.goto(`/writing/prompts/${TEST_PROMPTS.task2.id}`);
  const start = page
    .getByRole("main")
    .getByRole("button", { name: /^(Start an attempt|Starting…)$/ });
  await expect(start).toHaveText("Start an attempt");
  await expect(page.getByRole("link", { name: "Continue your attempt" })).toHaveCount(0);

  // A start that fails: the button comes back, with the keyboard focus.
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Couldn’t start your attempt. Try again." }),
  ).toBeVisible();
  await expect(start).toHaveText("Start an attempt");
  await expect(start).toBeEnabled();
  await expect(start).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/writing/prompts/${TEST_PROMPTS.task2.id}$`));

  // Pressed twice: one request while it works.
  await start.dblclick();
  await expect(start).toHaveText("Starting…");
  await expect(start).toBeDisabled();
  await expect(start).toHaveAttribute("aria-busy", "true");
  expect(posts).toBe(2);
  release();
  await expect(page).toHaveURL(/\/writing\/attempts\/[0-9a-f-]{36}$/);
  const path = new URL(page.url()).pathname;
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeVisible();
  expect(posts).toBe(2);

  // Back: the prompt offers the attempt just started.
  await page.goBack();
  await expect(page.getByRole("link", { name: "Continue your attempt" })).toHaveAttribute(
    "href",
    path,
  );
  await expect(page.getByRole("button", { name: "Start another attempt" })).toBeVisible();

  await page.goto("/writing/history");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
});

test("counts words, announces the minimum once, keeps the spell check choice, and asks before leaving unsaved text", async ({
  page,
}) => {
  await page.clock.install();
  await recordAnnouncements(page);
  const saves = await routeSaves(page);
  const path = await startAttempt(page, TEST_PROMPTS.task1.id);
  const { field, saveLine, wordCount } = await openEditor(page, path);
  const spelling = page.getByRole("button", { name: "Spell check and autocorrect", exact: true });
  await expect(wordCount).toHaveText("0 words · Minimum 150");
  await expect(spelling).toHaveAttribute("aria-pressed", "false");
  await expect(field).toHaveAttribute("spellcheck", "false");
  await expect(field).toHaveAttribute("autocorrect", "off");

  // The count follows typing.
  await field.click();
  await field.pressSequentially("Clinic");
  await expect(wordCount).toHaveText("1 word · 149 below the minimum of 150");
  await field.pressSequentially(" waits fell");
  await expect(wordCount).toHaveText("3 words · 147 below the minimum of 150");

  // Crossing the minimum is announced once typing pauses, and only once.
  await field.fill(Array(150).fill("clinic").join(" "));
  await expect(wordCount).toHaveText("150 words · Minimum of 150 reached");
  await page.clock.runFor(1_500);
  await expect
    .poll(() => minimumAnnouncements(page))
    .toEqual(["You’ve reached the minimum of 150 words."]);
  await field.press("Control+End");
  await field.pressSequentially(" and more");
  await expect(wordCount).toHaveText("152 words · Minimum of 150 reached");
  await page.clock.runFor(1_500);
  expect(await minimumAnnouncements(page)).toEqual(["You’ve reached the minimum of 150 words."]);

  // The spell check choice changes the field and survives a reload.
  await spelling.click();
  await expect(spelling).toHaveAttribute("aria-pressed", "true");
  await expect(spelling).toContainText("On");
  await expect(field).toHaveAttribute("spellcheck", "true");
  await expect(field).toHaveAttribute("autocorrect", "on");
  await field.blur();
  await expect(saveLine).toHaveText("Saved");
  await page.reload();
  await expect(field).toBeEditable();
  await expect(wordCount).toHaveText("152 words · Minimum of 150 reached");
  await expect(spelling).toHaveAttribute("aria-pressed", "true");
  await expect(field).toHaveAttribute("spellcheck", "true");
  // A draft already over the minimum says nothing about it.
  await page.clock.runFor(1_500);
  expect(await minimumAnnouncements(page)).toEqual([]);

  // Leaving with unsaved text asks first; once it is saved, nothing asks.
  const unsaved = saves.hold();
  await field.click();
  await field.press("Control+End");
  await field.pressSequentially(" extra");
  const asked = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  expect(page.isClosed()).toBe(false);
  await expect(field).toHaveValue(/ extra$/);
  unsaved.release();
  await expect(saveLine).toHaveText("Saved");
  const dialogs: string[] = [];
  // Accepting lets the page close, so an unexpected question fails the check below, not a timeout.
  page.on("dialog", (other) => {
    dialogs.push(other.type());
    void other.accept();
  });
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;
  expect(dialogs).toEqual([]);
});

test("finds a common mistake by keyboard at 320px, shows it in the draft and dismisses it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const { field } = await openEditor(page, await startAttempt(page, TEST_PROMPTS.task2.id));
  const text = "Some people depend on cars. Others depend of buses.";
  await field.fill(text);

  await page.getByRole("button", { name: "Check my writing" }).press("Enter");
  await expect(page.getByText(/^Checked: 1 common mistake, /)).toBeVisible();
  const finding = page.locator("details", { hasText: "depend of" });
  await expect(finding).toHaveAttribute("open");
  await expect(finding).toContainText("Many families depend on one income.");
  await expect(finding.getByRole("link", { name: /^depend on/ })).toHaveAttribute(
    "href",
    /^\/language\/depend-on/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await finding.getByRole("button", { name: /^Show in draft/ }).press("Enter");
  await expect(field).toBeFocused();
  const selected = await field.evaluate((element: HTMLTextAreaElement) =>
    element.value.slice(element.selectionStart, element.selectionEnd),
  );
  expect(selected).toBe("depend of");
  await expect(field).toHaveValue(text);

  await finding.getByRole("button", { name: /^Dismiss/ }).press("Enter");
  await expect(page.getByRole("heading", { name: "Common mistakes" })).toBeFocused();
  await expect(page.getByText("1 dismissed for this visit")).toBeVisible();
});

test("compares the finished answers to one prompt by keyboard at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const heading = page.getByRole("heading", { name: "Your answers to this prompt" });
  const write = async (text: string) => {
    const { field } = await openEditor(page, await startAttempt(page, TEST_PROMPTS.task2.id));
    await field.fill(text);
    // Not while writing, whatever was finished before.
    await expect(heading).toHaveCount(0);
    await page.getByRole("button", { name: "Finish attempt" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Finish attempt" }).click();
    await expect(page.getByText("This attempt can’t be changed.")).toBeVisible();
  };
  await write("Working from home is good.");
  await expect(heading).toHaveCount(0);

  await write("Working from home is good because it saves time.");
  await expect(heading).toBeVisible();
  const row = page.getByRole("row", { name: /Answer 2 \(this one\)/ });
  await expect(row.getByRole("cell", { name: "9", exact: true })).toBeAttached();
  await expect(row.getByText("Not rated")).toHaveCount(4);
  await page.getByText("What you wrote in answer 1").press("Enter");
  await expect(page.getByText("Working from home is good.", { exact: true })).toBeVisible();
  // The table scrolls on its own, from the keyboard too; the page doesn't.
  const table = page.getByRole("group", { name: /^Your answers to this prompt/ });
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // New ratings show as soon as they are saved.
  for (const name of [
    "Task Response",
    "Coherence and Cohesion",
    "Lexical Resource",
    "Grammatical Range and Accuracy",
  ]) {
    await page.getByLabel(name, { exact: true }).selectOption("6");
  }
  await page.getByRole("button", { name: "Save assessment" }).click();
  await expect(row.getByRole("cell", { name: "6", exact: true })).toHaveCount(4);

  await page.getByRole("link", { name: "Answer 1", exact: true }).press("Enter");
  await expect(page.getByRole("row", { name: /Answer 1 \(this one\)/ })).toBeVisible();
  await expect(page.getByText(/^What you wrote in answer/)).toHaveCount(0);
});
