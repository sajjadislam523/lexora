import type { Page } from "@playwright/test";

import { TEST_CARD } from "../test-questions";

import { expect, test } from "./fresh-learner";

/**
 * The Speaking journeys only a browser can prove (P11.10), with Chrome's fake microphone, which
 * needs no permission and plays beeps: recording, playing back and saving an answer, which survives
 * a reload; what the learner sees when the recording can't be kept or is gone; and transcription,
 * with a stand-in for the browser's speech recognition, because the real one needs an outside service.
 */
test.use({
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

const QUESTION = `/speaking/questions/${TEST_CARD.id}`;

/** Records about a second. */
async function record(page: Page) {
  await page.getByRole("button", { name: "Start recording" }).click();
  const stop = page.getByRole("button", { name: "Stop recording" });
  await expect(stop).toBeFocused();
  await expect(page.getByText(/^0:0[1-9]$/)).toBeVisible();
  await stop.click();
  // The button has gone, so the focus goes to the recording.
  await expect(page.getByRole("group", { name: "Your recording" })).toBeFocused();
}

/** Plays the recording on the page, and answers whether it moved. */
async function plays(page: Page) {
  const audio = page.locator("audio");
  await expect(audio).toBeVisible();
  // Its real length, once the player has read it, and back at the start.
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.duration)).toBeLessThan(10);
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBe(0);
  return audio.evaluate(async (a: HTMLAudioElement) => {
    a.muted = true;
    const moved = new Promise((resolve) =>
      a.addEventListener("timeupdate", () => a.currentTime > 0 && resolve(true)),
    );
    await a.play();
    return moved;
  });
}

const recordingsKept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open("lexora-speaking", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("recordings");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const count = request.result.transaction("recordings").objectStore("recordings").count();
          count.onsuccess = () => {
            request.result.close();
            resolve(count.result);
          };
        };
      }),
  );

test("records, saves, replays after a reload, changes and deletes an answer", async ({ page }) => {
  await page.goto(QUESTION);
  await record(page);
  expect(await plays(page)).toBe(true);
  await page.getByRole("button", { name: "Discard recording" }).click();
  await expect(page.getByRole("button", { name: "Start recording" })).toBeFocused();
  await record(page);

  // One rating asks for the rest, on the first one missing.
  await page.getByLabel("Fluency").selectOption("6");
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.getByLabel("Vocabulary")).toBeFocused();
  for (const name of ["Vocabulary", "Grammar", "Pronunciation"]) {
    await page.getByLabel(name).selectOption("7");
  }
  await page.getByLabel("Notes (optional)").fill("Browser notes.");
  await page.getByRole("button", { name: "Save attempt" }).click();

  await page.waitForURL("**/speaking/attempts/*");
  expect(await plays(page)).toBe(true);
  await page.reload();
  expect(await plays(page)).toBe(true);
  await expect(page.getByLabel("Fluency")).toHaveValue("6");
  await page.getByLabel("Fluency").selectOption("8");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();

  await page.getByRole("link", { name: "Attempt history" }).click();
  await expect(page.getByText("Your estimates: fluency 8")).toBeVisible();
  expect(await recordingsKept(page)).toBe(1);
  await page.getByRole("button", { name: /^Delete/ }).click();
  await page.getByRole("button", { name: "Delete attempt" }).click();
  await expect(page.getByText("No attempts yet")).toBeVisible();
  expect(await recordingsKept(page)).toBe(0);
});

test("saves without the recording when the browser is full, and says when one is gone", async ({
  page,
}) => {
  await page.goto(QUESTION);
  await record(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    Object.assign(window, { restorePut: () => (IDBObjectStore.prototype.put = put) });
  });
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.getByText("This browser has no room left for the recording.")).toBeVisible();
  await page.getByRole("button", { name: "Save without the recording" }).click();
  await page.waitForURL("**/speaking/attempts/*");
  await expect(page.getByText("You saved this attempt without a recording.")).toBeVisible();

  await page.evaluate(() => (window as unknown as { restorePut: () => void }).restorePut());
  await page.getByRole("link", { name: "Practise this question again" }).click();
  await record(page);
  // A recording kept by a save that fails goes when it is discarded.
  await page.route("**/api/speaking/attempts", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.getByText("Nothing you entered is lost.")).toBeVisible();
  expect(await recordingsKept(page)).toBe(1);
  await page.getByRole("button", { name: "Discard recording" }).click();
  await expect(page.getByText("Recording discarded.")).toBeAttached();
  await expect.poll(() => recordingsKept(page)).toBe(0);
  await record(page);
  await page.getByRole("button", { name: "Save attempt" }).click();
  await page.waitForURL("**/speaking/attempts/*");
  expect(await plays(page)).toBe(true);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        indexedDB.deleteDatabase("lexora-speaking").onsuccess = resolve;
      }),
  );
  await page.reload();
  await expect(page.getByText("This recording isn’t in this browser")).toBeVisible();
  // The rest of the attempt still works.
  await page.getByLabel("Notes (optional)").fill("Still here.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
});

test("says what to do when the microphone is refused", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("no", "NotAllowedError"));
  });
  await page.goto(QUESTION);
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByText("Lexora can’t use your microphone")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
});

test("transcribes into the transcript, which can be edited and is saved", async ({ page }) => {
  await page.addInitScript(() => {
    class Recognition extends EventTarget {
      onstart?: () => void;
      onresult?: (event: unknown) => void;
      onend?: () => void;
      start() {
        setTimeout(() => {
          this.onstart?.();
          this.onresult?.({
            results: [{ isFinal: true, 0: { transcript: "I go there on Sundays" } }],
          });
        });
      }
      stop() {
        setTimeout(() => this.onend?.());
      }
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: Recognition, webkitSpeechRecognition: Recognition });
  });
  await page.goto(QUESTION);
  await expect(page.getByText("may send your voice to its maker’s servers")).toBeVisible();
  await page.getByRole("button", { name: "Start transcription" }).click();
  await expect(page.getByText("Listening")).toBeVisible();
  const transcript = page.getByLabel("Transcript (optional)");
  await expect(transcript).toHaveValue("I go there on Sundays");
  // Saving waits until it is stopped.
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.getByText("Stop the transcription first, then save.")).toBeVisible();
  // So does checking.
  await page.getByRole("button", { name: "Check my transcript" }).click();
  await expect(page.getByText("Stop the transcription first, then check.")).toBeVisible();
  await page.getByRole("button", { name: "Stop transcription" }).click();
  await expect(page.getByRole("button", { name: "Start transcription" })).toBeFocused();
  await page.getByRole("button", { name: "Check my transcript" }).click();
  await expect(page.getByText(/^Checked: /)).toBeVisible();
  await transcript.fill("I go there on Sundays, usually alone.");
  await page.getByRole("button", { name: "Save attempt" }).click();
  await page.waitForURL("**/speaking/attempts/*");
  await expect(transcript).toHaveValue("I go there on Sundays, usually alone.");
});

test("checks the transcript by keyboard at 320px, before and after saving", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(QUESTION);
  await expect(
    page.getByText("Lexora gets only the text, when you check or save it."),
  ).toBeVisible();
  const check = page.getByRole("button", { name: "Check my transcript" });
  await check.press("Enter");
  await expect(page.getByText("There’s nothing to check yet.")).toBeVisible();

  const transcript = page.getByLabel("Transcript (optional)");
  // As a browser writes speech: no punctuation.
  const said = "I like the city but many shops depend of tourists";
  await transcript.fill(said);
  const finding = page.locator("details", { hasText: "depend of" });
  const showsAndSelects = async () => {
    await check.press("Enter");
    await expect(page.getByText(/^Checked: 1 common mistake, /)).toBeVisible();
    await expect(finding).toContainText("Many families depend on one income.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await finding.getByRole("button", { name: /^Show in transcript/ }).press("Enter");
    await expect(transcript).toBeFocused();
    const selected = await transcript.evaluate((field: HTMLTextAreaElement) =>
      field.value.slice(field.selectionStart, field.selectionEnd),
    );
    expect(selected).toBe("depend of");
    await expect(transcript).toHaveValue(said);
  };
  await showsAndSelects();

  // The field can't take a selection while it is being saved, so none is offered.
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("**/api/speaking/attempts", async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(transcript).toBeDisabled();
  await expect(finding.getByRole("button", { name: /^Show in transcript/ })).toHaveCount(0);
  letGo();
  await page.waitForURL("**/speaking/attempts/*");
  await showsAndSelects();
  await transcript.fill("I like the city but many shops depend on tourists");
  await expect(page.getByText("Your transcript has changed since this check.")).toBeVisible();
  await expect(finding.getByRole("button", { name: /^Show in transcript/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Check again" }).press("Enter");
  await expect(page.getByText(/^Checked: no common mistakes, /)).toBeVisible();
});

test("compares the answers to one question by keyboard at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const save = async (transcript: string) => {
    await page.goto(QUESTION);
    await page.getByLabel("Transcript (optional)").fill(transcript);
    await page.getByRole("button", { name: "Save attempt" }).click();
    await page.waitForURL("**/speaking/attempts/*");
  };
  const heading = page.getByRole("heading", { name: "Your answers to this question" });
  await save("I like the park.");
  await expect(page.getByRole("link", { name: "Practise this question again" })).toBeVisible();
  await expect(heading).toHaveCount(0);

  await save("I like the park near the river because it is quiet.");
  await expect(heading).toBeVisible();
  const row = page.getByRole("row", { name: /Answer 2 \(this one\)/ });
  await expect(row.getByRole("cell", { name: "11", exact: true })).toBeAttached();
  const before = page.getByText("What you said in answer 1");
  await before.press("Enter");
  await expect(page.getByText("I like the park.", { exact: true })).toBeVisible();
  // The table scrolls on its own, from the keyboard too; the page doesn't.
  const table = page.getByRole("group", { name: /^Your answers to this question/ });
  await table.focus();
  await expect(table).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // A change to the transcript is counted once it is saved.
  await page.getByLabel("Transcript (optional)").fill("Much shorter now.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row.getByRole("cell", { name: "3", exact: true })).toBeAttached();

  await page.getByRole("link", { name: "Answer 1", exact: true }).press("Enter");
  await expect(page.getByRole("row", { name: /Answer 1 \(this one\)/ })).toBeVisible();
  await expect(page.getByText(/^What you said in answer/)).toHaveCount(0);
});

test("shows the useful expressions in the saved transcript at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(QUESTION);
  const heading = page.getByRole("heading", { name: "Expressions you used" });
  // No punctuation, as a browser writes speech.
  await page
    .getByLabel("Transcript (optional)")
    .fill(
      "it is quiet because of the river and what's more the community looks after it because they like it",
    );
  await page.getByRole("button", { name: "Save attempt" }).click();
  await page.waitForURL("**/speaking/attempts/*");
  const used = page.getByRole("region", { name: "Expressions you used" });
  await expect(used.getByRole("listitem")).toHaveCount(3);
  await expect(used.locator("mark")).toHaveText(["what's more", "community", "because"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // It follows what is saved.
  await page.getByLabel("Transcript (optional)").fill("It is quiet there.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(used.getByText("None this time.")).toBeVisible();
  await page.getByLabel("Transcript (optional)").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading).toHaveCount(0);
});

test("keeps everything else in a browser without transcription", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined });
  });
  await page.goto(QUESTION);
  await expect(page.getByText("This browser can’t turn speech into text.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start transcription" })).toHaveCount(0);
  await record(page);
  await page.getByRole("button", { name: "Save attempt" }).click();
  await page.waitForURL("**/speaking/attempts/*");
});
