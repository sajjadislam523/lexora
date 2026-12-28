import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingAttemptPage, { generateMetadata } from "@/app/(app)/writing/attempts/[id]/page";
import { WritingAttemptUnavailable, WritingAttemptView } from "@/features/writing/attempt-view";
import { WritingAutosaveIndicator } from "@/features/writing/autosave-indicator";
import { openDraft } from "@/features/writing/draft-keeper";
import { loadAssessments } from "@/features/writing/load-assessments";
import { loadAttempt } from "@/features/writing/load-attempt";
import type { ModelAnswerView } from "@/writing/model-answer-views";
import { loadModelAnswers } from "@/features/writing/load-model-answers";
import { estimateText, ModelAnswers } from "@/components/model-answers/model-answers";
import { SelfAssessment } from "@/features/writing/self-assessment";
import { openAttemptTimer, type TimerKeeper } from "@/features/writing/timer-keeper";
import { WordCountIndicator } from "@/features/writing/word-count-indicator";
import { RecentAttempts } from "@/features/writing/writing-dashboard";
import { requireSession } from "@/server/auth/session";
import {
  getWritingAttemptWithPrompt,
  listFinishedAnswersToPrompt,
  listLatestWritingAssessments,
  listWritingAssessments,
  type WritingAssessment,
  type WritingAttemptWithPrompt,
} from "@/server/repositories/writing-attempts";

import type { SaveStatus } from "@/writing/autosave";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";
import type { SavedAssessment } from "@/writing/self-assessment";

import { promptRow } from "./writing-prompt-fixture";

// The editor uses the router, which exists only inside Next. The rest stays real: notFound().
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
// Watched, not replaced: the editor opens the attempt's timer with the stored writing time.
vi.mock("@/features/writing/timer-keeper", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/features/writing/timer-keeper")>();
  return { ...real, openAttemptTimer: vi.fn(real.openAttemptTimer) };
});
vi.mock("@/features/writing/draft-keeper", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/features/writing/draft-keeper")>();
  return { ...real, openDraft: vi.fn(real.openDraft) };
});
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({
  getWritingAttemptWithPrompt: vi.fn(),
  listWritingAssessments: vi.fn(async () => []),
  listFinishedAnswersToPrompt: vi.fn(async () => ({ answers: [], total: 0 })),
  listLatestWritingAssessments: vi.fn(async () => []),
}));
vi.mock("@/features/writing/load-model-answers", () => ({
  loadModelAnswers: vi.fn(async () => []),
}));

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
/** The page up to the Phase 10 sections: the prompt and the answer, without the writing check. */
const answerPart = (html: string) => html.split('<section aria-labelledby="analysis-title"')[0]!;
const at = new Date("2026-12-16T10:00:00Z");

function found(
  attempt: Partial<WritingAttemptWithPrompt["attempt"]> = {},
  prompt: WritingAttemptWithPrompt["prompt"] = promptRow("task-1-commuting-linton"),
): WritingAttemptWithPrompt {
  return {
    attempt: {
      id: ID,
      promptId: prompt.id,
      title: null,
      draft: "",
      revision: 0,
      status: "draft",
      startedAt: at,
      completedAt: null,
      elapsedSeconds: 0,
      wordCount: 0,
      createdAt: at,
      updatedAt: at,
      ...attempt,
    },
    prompt,
  };
}

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(getWritingAttemptWithPrompt).mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("loading an attempt", () => {
  it("reads the given learner's attempt", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    expect(await loadAttempt("learner", ID)).toEqual(found());
    expect(getWritingAttemptWithPrompt).toHaveBeenCalledWith("learner", ID);
  });

  it("is a 404 when the learner has no such attempt", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(null);
    await expect(loadAttempt("learner", ID)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });

  it("reports a failed read as null, not a 404, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValue(new TypeError("secret detail"));
    expect(await loadAttempt("learner", ID)).toBeNull();
    expect(log.mock.calls).toEqual([["Writing attempt failed to load", "TypeError"]]);
  });
});

describe("the route", () => {
  const props = { params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) };

  it.each([
    ["page", () => WritingAttemptPage(props)],
    ["title", () => generateMetadata(props)],
  ])("checks the session before the %s reads the attempt", async (_, run) => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(run()).rejects.toThrow("to sign-in");
    expect(getWritingAttemptWithPrompt).not.toHaveBeenCalled();
  });

  it("reads as the session's learner", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    await WritingAttemptPage(props);
    expect(getWritingAttemptWithPrompt).toHaveBeenCalledWith("learner", ID);
  });

  it("is titled with the attempt, its prompt, or plainly when it couldn't be read", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValueOnce(found({ title: "Second go" }));
    expect(await generateMetadata(props)).toEqual({ title: "Your attempt: Second go" });
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValueOnce(found());
    expect(await generateMetadata(props)).toEqual({
      title: "Your attempt: How people commute in Linton",
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValueOnce(new Error("down"));
    expect(await generateMetadata(props)).toEqual({ title: "Writing attempt" });
  });
});

describe("the comparison with the other answers (Phase 24)", () => {
  const props = { params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) };
  const page = async () =>
    renderToStaticMarkup(await WritingAttemptPage(props)).replaceAll("<!-- -->", "");
  const answer = (number: number, id: string, previousDraft: string | null = null) => ({
    id,
    number,
    completedAt: new Date(Date.now() - (20 - number) * 86_400_000),
    elapsedSeconds: number === 12 ? 0 : 2_290,
    wordCount: 1_000 + number,
    previousDraft,
  });
  const completed = () => found({ status: "completed", completedAt: at, draft: "My own words." });
  beforeEach(() => vi.mocked(listFinishedAnswersToPrompt).mockClear());

  it("lists the finished answers with their latest ratings, and opens the one before", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(completed());
    vi.mocked(listFinishedAnswersToPrompt).mockResolvedValueOnce({
      answers: [answer(13, ID), answer(12, "other-12", "What I wrote before.")],
      total: 13,
    });
    vi.mocked(listLatestWritingAssessments).mockResolvedValueOnce([
      {
        attemptId: ID,
        taskAchievementResponse: 6,
        coherenceCohesion: 7,
        lexicalResource: 6,
        grammarAccuracy: 5,
        createdAt: at,
      },
    ]);
    const html = await page();
    expect(listFinishedAnswersToPrompt).toHaveBeenCalledExactlyOnceWith(
      "learner",
      completed().prompt.id,
      ID,
      10,
    );
    expect(listLatestWritingAssessments).toHaveBeenCalledWith("learner", [ID, "other-12"]);
    const section = html
      .split('<section aria-labelledby="answers-title"')[1]!
      .split("</section>")[0]!;
    expect(section).toContain("Showing 2 of your 13 answers.");
    expect(section).toContain("Answer 13 (this one)");
    expect(section).toMatch(/href="\/writing\/attempts\/other-12"[^>]*>Answer 12</);
    expect(section).toContain("Completed 7 days ago");
    // This prompt is a Task 1, so its first criterion has that task's name.
    for (const text of ["Task Achievement", "1,013", "38 minutes", "Not timed"]) {
      expect(section).toContain(text);
    }
    expect(section.match(/Not rated/g)).toHaveLength(4);
    expect(section).toContain("What you wrote in answer 12");
    expect(section).toContain("What I wrote before.");
  });

  it("is left out while the learner is writing, and with a single finished answer", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    expect(await page()).not.toContain("Your answers to this prompt");
    expect(listFinishedAnswersToPrompt).not.toHaveBeenCalled();
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(completed());
    vi.mocked(listFinishedAnswersToPrompt).mockResolvedValueOnce({
      answers: [answer(1, ID)],
      total: 1,
    });
    expect(await page()).not.toContain("Your answers to this prompt");
  });

  it("offers no earlier text when that answer is blank", async () => {
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(completed());
    vi.mocked(listFinishedAnswersToPrompt).mockResolvedValueOnce({
      answers: [answer(2, ID), answer(1, "other-1", " \n ")],
      total: 2,
    });
    const html = await page();
    expect(html).toContain("Your answers to this prompt");
    expect(html).not.toContain("What you wrote in answer");
  });

  it("says so when the others can't be read, and the page still works", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(completed());
    vi.mocked(listFinishedAnswersToPrompt).mockRejectedValueOnce(new TypeError("secret detail"));
    const html = await page();
    expect(html).toContain("Your other answers aren’t available right now");
    expect(html).toContain("My own words.");
    expect(log.mock.calls).toEqual([["Writing answers failed to load", "TypeError"]]);
  });
});

describe("the attempt page", () => {
  const render = (props: WritingAttemptWithPrompt) =>
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        ...props,
        modelAnswers: [],
        assessments: [],
        canStartAgain: true,
        now: at,
      }),
    );

  it("shows the question, its chart and where the attempt stands", () => {
    const attempt = found();
    const html = render(attempt);
    expect(html).toMatch(/<h1[^>]*>How people commute in Linton<\/h1>/);
    expect(html).toContain("Writing Task 1");
    expect(html).toContain("In progress");
    expect(html).toContain("Line graph · Transport · Intermediate");
    expect(html).toContain(attempt.prompt.prompt);
    expect(html).toContain(attempt.prompt.instructions);
    expect(html).toMatch(/<figure[\s\S]*Commuters in Linton by mode, 2000–2020[\s\S]*<\/figure>/);
  });

  it("shows the learner's own title, with the prompt's beside the facts", () => {
    const html = render(found({ title: "Second go" }));
    expect(html).toMatch(/<h1[^>]*>Second go<\/h1>/);
    expect(html).toContain("How people commute in Linton · Line graph");
  });

  it("opens on a retired prompt, still to be written, without a link to the prompt's page", () => {
    const html = render(found({}, promptRow("task-2-remote-work", { status: "retired" })));
    expect(html).toContain("Writing Task 2");
    expect(html).toContain("Benefits and drawbacks · Work and careers · Intermediate");
    expect(html).toContain("<textarea");
    expect(html).not.toContain("/writing/prompts/");
    expect(html).not.toContain("draft-badge");
  });

  it("labels a draft prompt", () => {
    expect(render(found({}, promptRow("task-2-remote-work", { status: "draft" })))).toContain(
      "draft-badge",
    );
  });

  it("offers another try at the same address when the read failed", () => {
    const html = renderToStaticMarkup(createElement(WritingAttemptUnavailable, { id: ID }));
    expect(html).toContain('role="alert"');
    expect(html).toMatch(new RegExp(`href="/writing/attempts/${ID}"[^>]*>Try again`));
  });
});

describe("the answer", () => {
  const DRAFT = "First paragraph, with <em> & “quotes”.\n\nSecond paragraph.";
  const ESCAPED = DRAFT.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
  const render = (attempt: Partial<WritingAttemptWithPrompt["attempt"]>) =>
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        ...found(attempt),
        modelAnswers: [],
        assessments: [],
        canStartAgain: true,
        now: at,
      }),
    );
  /** React keeps some attribute names in camel case in HTML, where case doesn't matter. */
  const textarea = (html: string) => html.match(/<textarea\b[^>]*>/)![0].toLowerCase();

  it("is written in one labelled field, which holds the stored draft", () => {
    const html = render({ draft: DRAFT });
    expect(answerPart(html).match(/<textarea\b/g)).toHaveLength(1);
    expect(html).toContain('<label for="answer">Your answer</label>');
    expect(textarea(html)).toContain('id="answer"');
    expect(html.match(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/)![1]).toBe(ESCAPED);
  });

  it("can't be typed in until the page is ready, which would lose the typing", () => {
    expect(textarea(render({ draft: DRAFT }))).toContain('readonly=""');
  });

  it("saves itself, and says so under the field: that it will, or that it has", () => {
    const status = (html: string) =>
      html.split("</textarea>")[1]!.match(/<p data-slot="save-status"[^>]*>(.*?)<\/p>/)![1];
    expect(status(render({}))).toBe("Saves as you write");
    expect(status(render({ draft: DRAFT, revision: 3 }))).toMatch(/<\/svg>Saved$/);
    // A learner can delete everything. That is saved too, so it doesn't look new.
    expect(status(render({ revision: 4 }))).toMatch(/<\/svg>Saved$/);
    expect(render({ draft: DRAFT, revision: 3 })).not.toContain("isn’t saved");
  });

  it("stops at the length the database takes, and keeps no text of the browser's own", () => {
    const field = textarea(render({}));
    expect(field).toContain(`maxlength="${WRITING_ATTEMPT_LIMITS.draftChars}"`);
    expect(field).toContain('autocomplete="off"');
    const full = "a".repeat(WRITING_ATTEMPT_LIMITS.draftChars);
    expect(render({ draft: full })).toContain("You’ve reached the limit of 20,000 characters.");
    expect(render({ draft: full.slice(1) })).not.toContain("You’ve reached the limit");
  });

  it("starts without spelling help, and has a button that says so", () => {
    const html = render({});
    expect(textarea(html)).toContain('spellcheck="false"');
    expect(textarea(html)).toContain('autocorrect="off"');
    const button = html.match(/<button\b[\s\S]*?<\/button>/g)!.filter((b) => b.includes("Spell"));
    expect(button).toHaveLength(1);
    expect(button[0]).toContain('aria-pressed="false"');
    expect(button[0]).toMatch(/Spell check and autocorrect<span aria-hidden="true"[^>]*>Off</);
  });

  it.each(["completed", "archived"] as const)("is only read once the attempt is %s", (status) => {
    const html = render({ status, draft: DRAFT, completedAt: at });
    expect(html).toContain(ESCAPED);
    expect(html).toContain("This attempt can’t be changed.");
    expect(answerPart(html)).not.toMatch(/<(textarea|button|input|select)\b|save-status|[Tt]imer/);
  });

  it("can be finished while in progress, once the page is ready", () => {
    const button = answerPart(render({ draft: DRAFT })).match(
      /<button\b[^>]*>Finish attempt<\/button>/,
    )![0];
    expect(button).toContain('aria-haspopup="dialog"');
    expect(button).toContain("disabled");
  });

  it("shows when a finished attempt was completed, its writing time, and a link to start again", () => {
    const html = answerPart(
      render({ status: "completed", draft: DRAFT, completedAt: at, elapsedSeconds: 2_290 }),
    );
    expect(html).toContain("Completed less than a day ago · Timed for 38 minutes");
    expect(html).toMatch(/href="\/writing\/prompts\/[^"]+"[^>]*>Answer this prompt again</);
    // Deleting it stays in the history.
    expect(html).not.toContain("Delete");
    // Announced only right after finishing it here.
    expect(html).not.toContain("Attempt finished.");
  });

  it("offers no way to start again once the prompt isn't visible", () => {
    const html = renderToStaticMarkup(
      createElement(WritingAttemptView, {
        ...found({ status: "completed", draft: DRAFT, completedAt: at }),
        modelAnswers: [],
        assessments: [],
        canStartAgain: false,
        now: at,
      }),
    );
    expect(html).not.toContain("/writing/prompts/");
  });

  it("says when a completed attempt has no text", () => {
    expect(render({ status: "completed", completedAt: at })).toContain(
      "You didn’t write anything in this attempt.",
    );
  });
});

describe("whether the text is saved", () => {
  const render = (status: SaveStatus, props: { saving?: boolean; recovered?: boolean } = {}) =>
    renderToStaticMarkup(
      createElement(WritingAutosaveIndicator, {
        status,
        saving: false,
        recovered: false,
        attemptId: ID,
        field: { current: null },
        onRetry: () => {},
        ...props,
      }),
    );
  const line = (html: string) => html.match(/<p data-slot="save-status"([^>]*)>(.*?)<\/p>/)!;
  const textOf = (html: string) => html.replace(/<[^>]+>/g, "");
  const announced = (html: string) => html.match(/<p role="status"[^>]*>(.*?)<\/p>/)![1];
  const actions = (html: string) =>
    [...html.matchAll(/<(button|a)\b[^>]*>(.*?)<\/\1>/g)].map(([, , label]) => textOf(label!));
  const KEEPS_TRYING = "Your latest changes aren’t saved. Lexora keeps trying.";

  it.each<[SaveStatus, string, string, string[]]>([
    ["new", "Saves as you write", "text-muted-foreground", []],
    ["unsaved", "Unsaved changes", "text-muted-foreground", []],
    ["saving", "Saving…", "text-muted-foreground", []],
    ["saved", "Saved", "text-muted-foreground", []],
    ["unavailable", "Save failed. Trying again…", "text-warning", ["Try now"]],
    ["offline", "You’re offline. Not saved yet.", "text-warning", ["Try now"]],
    ["rate_limited", "Save failed. Trying again in a moment.", "text-warning", []],
  ])("%s: says %j, without a callout", (status, words, tone, buttons) => {
    const html = render(status);
    const [, attributes, content] = line(html);
    expect(textOf(content!)).toBe(words);
    expect(attributes).toContain(tone);
    expect(attributes).not.toMatch(/role=|aria-live/);
    expect(actions(html)).toEqual(buttons);
    expect(html).not.toContain('role="alert"');
    // Screen readers hear a failure once, and never an ordinary save.
    expect(announced(html)).toBe(tone === "text-warning" ? KEEPS_TRYING : "");
  });

  it.each<[SaveStatus, string, string[]]>([
    ["signed_out", "Your session ended", ["Sign in (opens in a new tab)", "Try again"]],
    [
      "conflict",
      "A newer version was saved somewhere else",
      ["Open the saved version (opens in a new tab)"],
    ],
    ["finished", "This attempt is finished", []],
    ["not_found", "This attempt can’t be saved", ["Try again"]],
    ["refused", "Your text can’t be saved right now", ["Try again"]],
  ])("%s: stops, and an alert says %j and what to do", (status, title, buttons) => {
    const html = render(status, { recovered: true });
    expect(textOf(line(html)[2]!)).toBe("Save failed");
    expect(line(html)[1]).toContain("text-danger");
    const alert = html.match(/<div[^>]*role="alert"[^>]*>[\s\S]*/)![0];
    expect(alert).toContain(title);
    expect(actions(alert)).toEqual(buttons);
    expect(announced(html)).toBe(""); // the alert speaks for itself
    // Trying again keeps the alert, so it isn't read out twice.
    const again = render(status, { saving: true });
    expect(textOf(line(again)[2]!)).toBe("Saving…");
    expect(again).toContain(title);
  });

  it("opens links in a new tab, because this one holds unsaved text", () => {
    const links = (status: SaveStatus) => render(status).match(/<a\b[^>]*>/g);
    expect(links("signed_out")).toEqual([
      expect.stringMatching(/href="\/sign-in\?next=\/writing"[^>]*target="_blank"/),
    ]);
    expect(links("conflict")).toEqual([
      expect.stringMatching(new RegExp(`href="/writing/attempts/${ID}"[^>]*target="_blank"`)),
    ]);
  });

  it("says that saving works again, only after a problem", () => {
    expect(announced(render("saved", { recovered: true }))).toBe("Saving works again.");
    expect(announced(render("saved"))).toBe("");
    expect(announced(render("offline", { recovered: true }))).toBe(KEEPS_TRYING);
  });
});

describe("the timer", () => {
  const render = (prompt = promptRow("task-1-commuting-linton")) =>
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        canStartAgain: true,
        ...found({}, prompt),
        modelAnswers: [],
        assessments: [],
        now: at,
      }),
    );
  const timer = (html: string) =>
    html.match(/<div role="group" aria-label="Writing timer">[\s\S]*?<p role="status"/)![0];
  const chosen = (html: string) =>
    [...timer(html).matchAll(/<option value="(\d+)"( selected="")?>/g)]
      .filter(([, , selected]) => selected)
      .map(([, minutes]) => Number(minutes));

  it("starts at the prompt's suggested time, ready to start, above the answer", () => {
    const html = render();
    expect(html.indexOf("Writing timer")).toBeLessThan(html.indexOf('id="answer-title"'));
    expect(timer(html)).toMatch(
      /<label for="timer-length"[^>]*>Timer<span class="sr-only"> length<\/span><\/label>/,
    );
    expect(timer(html)).toContain('id="timer-length"');
    expect(chosen(html)).toEqual([20]);
    expect(chosen(render(promptRow("task-2-remote-work")))).toEqual([40]);
    expect(timer(html)).toMatch(
      /<button\b[^>]*type="button"[^>]*>[\s\S]*Start<span class="sr-only"> timer<\/span><\/button>/,
    );
    // Reset comes only once the timer has started.
    expect(timer(html).match(/<button\b/g)).toHaveLength(1);
  });

  it("offers 5 to 90 minutes in steps of 5, and a prompt's own length between them", () => {
    const options = (html: string) =>
      [...timer(html).matchAll(/<option value="(\d+)"/g)].map(([, minutes]) => Number(minutes));
    expect(options(render())).toEqual([
      5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90,
    ]);
    const odd = render(promptRow("task-2-remote-work", { suggestedMinutes: 33 }));
    expect(options(odd)).toContain(33);
    expect(chosen(odd)).toEqual([33]);
    expect(timer(odd)).toContain(">33 min<");
  });

  it("is opened with the attempt's stored writing time", () => {
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        canStartAgain: true,
        ...found({ elapsedSeconds: 754 }),
        modelAnswers: [],
        assessments: [],
        now: at,
      }),
    );
    expect(openAttemptTimer).toHaveBeenLastCalledWith(ID, 20, 754);
  });

  it("hands the draft the timer's writing time, so each save carries it", () => {
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        canStartAgain: true,
        ...found({ draft: "Text", revision: 3, elapsedSeconds: 754 }),
        modelAnswers: [],
        assessments: [],
        now: at,
      }),
    );
    const timer = vi.mocked(openAttemptTimer).mock.results.at(-1)!.value as TimerKeeper;
    // Compared by reference: a stand-in reader fails.
    expect(openDraft).toHaveBeenLastCalledWith(
      ID,
      { draft: "Text", revision: 3 },
      timer.elapsedSeconds,
    );
    expect(timer.elapsedSeconds()).toBe(754);
  });
});

describe("the word count", () => {
  const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");
  const essay = (minimumWords: number) => promptRow("task-2-remote-work", { minimumWords });
  const render = (attempt: Partial<WritingAttemptWithPrompt["attempt"]>, minimumWords = 250) =>
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        ...found(attempt, essay(minimumWords)),
        modelAnswers: [],
        assessments: [],
        canStartAgain: true,
        now: at,
      }),
    );
  const indicators = (html: string) => html.match(/<p data-slot="word-count"[\s\S]*?<\/p>/g) ?? [];
  const textOf = (html: string) => html.replace(/<[^>]+>/g, "");

  it.each([
    [0, "0 words · Minimum 250", false],
    [1, "1 word · 249 below the minimum of 250", true],
    [249, "249 words · 1 below the minimum of 250", true],
    [250, "250 words · Minimum of 250 reached", false],
    [251, "251 words · Minimum of 250 reached", false],
    [1200, "1,200 words · Minimum of 250 reached", false],
  ])(
    "says where %i words stand, in words, and warns only below the minimum",
    (count, text, warns) => {
      const html = renderToStaticMarkup(createElement(WordCountIndicator, { count, minimum: 250 }));
      expect(textOf(html)).toBe(text);
      expect(html.includes("text-warning")).toBe(warns);
    },
  );

  it("counts the text on the page, not the stored number, against the prompt's own minimum", () => {
    const shown = indicators(render({ draft: words(59), wordCount: 99 }, 60));
    expect(shown.map(textOf)).toEqual(["59 words · 1 below the minimum of 60"]);
  });

  it("isn't tied to the field, and the first HTML has nothing to announce", () => {
    const html = render({ draft: words(300) });
    expect(html.match(/<textarea\b[^>]*>/)![0]).not.toContain("aria-describedby");
    // The timer, saving, the length limit and the minimum.
    const statuses = [...answerPart(html).matchAll(/<p role="status"[^>]*>([\s\S]*?)<\/p>/g)];
    expect(statuses.map(([, message]) => message)).toEqual(["", "", "", ""]);
    expect(indicators(html)[0]).not.toMatch(/role=|aria-live/);
  });

  it.each(["completed", "archived"] as const)("is shown for %s text, if there is any", (status) => {
    const finished = { status, completedAt: at, wordCount: 99 };
    expect(indicators(render({ ...finished, draft: words(250) })).map(textOf)).toEqual([
      "250 words · Minimum of 250 reached",
    ]);
    expect(indicators(render(finished))).toEqual([]);
  });
});

describe("the dashboard's attempts", () => {
  it("open their own pages, each link described by its details", () => {
    const { attempt, prompt } = found();
    const html = renderToStaticMarkup(
      createElement(RecentAttempts, {
        attempts: [{ ...attempt, taskType: prompt.taskType, promptTitle: prompt.title }],
        now: at,
      }),
    );
    const link = html.match(new RegExp(`<a [^>]*href="/writing/attempts/${ID}"[^>]*>`))![0];
    const details = link.match(/aria-describedby="([^"]+)"/)![1]!;
    expect(html).toMatch(new RegExp(`<p id="${details}"[^>]*>Task 1 · Nothing written yet`));
  });

  it("link to the history with View all, only when there are some", () => {
    const { attempt, prompt } = found();
    const dashboard = (attempts: Parameters<typeof RecentAttempts>[0]["attempts"]) =>
      renderToStaticMarkup(createElement(RecentAttempts, { attempts, now: at }));
    const html = dashboard([{ ...attempt, taskType: prompt.taskType, promptTitle: prompt.title }]);
    const viewAll = html.match(/<a [^>]*href="\/writing\/history"[^>]*>([\s\S]*?)<\/a>/);
    expect(viewAll?.[1]).toBe('View all<span class="sr-only"> attempts</span>');
    // In the heading row, after the heading.
    expect(html.indexOf("Recent attempts")).toBeLessThan(html.indexOf('href="/writing/history"'));
    for (const none of [[], null]) expect(dashboard(none)).not.toContain('href="/writing/history"');
    // A failed read tries the Writing Lab again.
    expect(dashboard(null)).toMatch(/<a [^>]*href="\/writing"[^>]*>Try again<\/a>/);
  });

  it("have no delete button: deleting is on the history (P9.9c)", () => {
    const { attempt, prompt } = found();
    const html = renderToStaticMarkup(
      createElement(RecentAttempts, {
        attempts: [{ ...attempt, taskType: prompt.taskType, promptTitle: prompt.title }],
        now: at,
      }),
    );
    expect(html).not.toMatch(/aria-label="Delete/);
    expect(html).not.toContain('aria-haspopup="dialog"');
  });
});

describe("model answers on the attempt page (P10.8b)", () => {
  const props = { params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) };
  /** Test data only, invented for these tests. */
  const view = (overrides: Partial<ModelAnswerView> = {}): ModelAnswerView => ({
    id: "task-1-commuting-linton-test",
    intro: "Groups the figures by trend.",
    estimatedBand: 7.5,
    status: "published",
    paragraphs: ["Overall, car use fell.", "Cycling, in contrast, rose."],
    notes: [
      {
        id: "overall",
        phrase: "Overall,",
        kind: "linking",
        note: "Signals the overview.",
        span: { paragraph: 0, start: 0, end: 8 },
        link: { href: "/language/overall#sense-summary", label: "overall" },
      },
      { id: "rose", phrase: "rose", kind: "vocabulary", note: "Unplaced.", span: null, link: null },
    ],
    ...overrides,
  });
  const render = (answers: ModelAnswerView[] | null) =>
    renderToStaticMarkup(createElement(ModelAnswers, { answers }));

  it("reads the prompt's answers only once the attempt is the learner's", async () => {
    vi.mocked(loadModelAnswers).mockClear();
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    await WritingAttemptPage(props);
    expect(loadModelAnswers).toHaveBeenCalledWith("task-1-commuting-linton");
    vi.mocked(loadModelAnswers).mockClear();
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(null);
    await expect(WritingAttemptPage(props)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValue(new Error("down"));
    await WritingAttemptPage(props);
    expect(loadModelAnswers).not.toHaveBeenCalled();
  });

  it("comes after the answer in the page, so one column reads prompt, answer, model answers", () => {
    const html = renderToStaticMarkup(
      createElement(WritingAttemptView, {
        ...found(),
        modelAnswers: [view()],
        assessments: [],
        canStartAgain: true,
        now: at,
      }),
    );
    expect(html.indexOf('id="answer"')).toBeGreaterThan(-1);
    expect(html.indexOf('id="model-answers-title"')).toBeGreaterThan(html.indexOf('id="answer"'));
  });

  it("is closed at first, and names its estimate as Lexora's, never an official score", () => {
    const html = render([view()]);
    expect(html).toContain("<details");
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain("Lexora’s estimate: band 7.5");
    expect(html).not.toMatch(/official/i);
    expect(estimateText(8)).toBe("Lexora’s estimate: band 8");
    expect(estimateText(null)).toBeNull();
  });

  it("marks the placed phrases, lists every note, and opens language links in a new tab", () => {
    const html = render([view()]);
    expect(html).toMatch(/<mark[^>]*>Overall,<\/mark> car use fell\./);
    expect(html).toContain("Signals the overview.");
    expect(html).toContain("Unplaced.");
    expect(html).toMatch(
      /<a href="\/language\/overall#sense-summary" target="_blank" rel="noopener"/,
    );
    expect(html).toContain("(opens in a new tab)");
  });

  it("numbers several answers, and badges a draft only", () => {
    const html = render([view(), view({ id: "second", status: "draft" })]);
    expect(html).toContain("Model answer 1");
    expect(html).toContain("Model answer 2");
    expect(html.match(/data-slot="draft-badge"/g)).toHaveLength(1);
    expect(render([view()])).not.toContain("Model answer 1");
  });

  it("says when a prompt has none, or when they couldn't be read", () => {
    expect(render([])).toContain("No model answer for this prompt yet.");
    const unavailable = render(null);
    expect(unavailable).toContain("Model answers aren’t available right now");
    expect(unavailable).toContain("Your answer isn’t affected.");
  });
});

describe("self-assessment on the attempt page (P10.7b)", () => {
  const props = { params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) };
  const now = new Date("2026-12-20T10:00:00Z");
  const saved = (id: string, createdAt: string, notes: string | null = null): SavedAssessment => ({
    id,
    ratings: {
      taskAchievementResponse: 6,
      coherenceCohesion: 7,
      lexicalResource: 5,
      grammarAccuracy: 6,
    },
    notes,
    createdAt,
  });
  const renderSection = (overrides: Partial<Parameters<typeof SelfAssessment>[0]> = {}): string =>
    renderToStaticMarkup(
      createElement(SelfAssessment, {
        attemptId: ID,
        taskType: "task_1",
        assessments: [],
        now: now.toISOString(),
        canAssess: true,
        ...overrides,
      }),
    );
  const page = (
    attempt: Partial<WritingAttemptWithPrompt["attempt"]> = {},
    prompt = promptRow("task-1-commuting-linton"),
  ) =>
    renderToStaticMarkup(
      createElement(WritingAttemptView, {
        canStartAgain: true,
        ...found(attempt, prompt),
        modelAnswers: [],
        assessments: [],
        now,
      }),
    );

  it("reads the learner's assessments only once the attempt is theirs", async () => {
    vi.mocked(listWritingAssessments).mockClear();
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(found());
    await WritingAttemptPage(props);
    expect(listWritingAssessments).toHaveBeenCalledWith("learner", ID);
    vi.mocked(listWritingAssessments).mockClear();
    vi.mocked(getWritingAttemptWithPrompt).mockResolvedValue(null);
    await expect(WritingAttemptPage(props)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getWritingAttemptWithPrompt).mockRejectedValue(new Error("down"));
    await WritingAttemptPage(props);
    expect(listWritingAssessments).not.toHaveBeenCalled();
  });

  it("passes on ratings, notes and the date, never the user or attempt ID", async () => {
    const row: WritingAssessment = {
      id: "a1",
      attemptId: ID,
      userId: "learner",
      taskAchievementResponse: 6,
      coherenceCohesion: 7,
      lexicalResource: 5,
      grammarAccuracy: 6,
      notes: "Linking was thin.",
      createdAt: at,
    };
    vi.mocked(listWritingAssessments).mockResolvedValueOnce([row]);
    expect(await loadAssessments("learner", ID)).toEqual([
      saved("a1", at.toISOString(), "Linking was thin."),
    ]);
  });

  it("reports a failed read as null, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingAssessments).mockRejectedValueOnce(new TypeError("secret detail"));
    expect(await loadAssessments("learner", ID)).toBeNull();
    expect(log.mock.calls).toEqual([["Writing assessments failed to load", "TypeError"]]);
  });

  it("sits after the answer and before the model answers", () => {
    const html = page();
    const section = html.indexOf('id="self-assessment-title"');
    expect(section).toBeGreaterThan(html.indexOf('id="answer"'));
    expect(html.indexOf('id="model-answers-title"')).toBeGreaterThan(section);
  });

  it.each([
    ["task_1", "Task Achievement", "Task Response"],
    ["task_2", "Task Response", "Task Achievement"],
  ] as const)(
    "names the %s criteria, explains each, and offers whole bands 9 to 1",
    (taskType, name, other) => {
      const html = renderSection({ taskType });
      const labels = [...html.matchAll(/<label for="[^"]*"[^>]*>([^<]*)<\/label>/g)].map(
        ([, l]) => l,
      );
      expect(labels).toEqual([
        name,
        "Coherence and Cohesion",
        "Lexical Resource",
        "Grammatical Range and Accuracy",
        "Notes (optional)",
      ]);
      expect(html).not.toContain(other);
      const selects = html.match(/<select\b[\s\S]*?<\/select>/g)!;
      expect(selects).toHaveLength(4);
      for (const select of selects) {
        expect([...select.matchAll(/<option value="([^"]*)"/g)].map(([, v]) => v)).toEqual([
          "",
          "9",
          "8",
          "7",
          "6",
          "5",
          "4",
          "3",
          "2",
          "1",
        ]);
        expect(select).toMatch(/aria-describedby="[^"]*-hint"/);
      }
      // The band groups wait behind a disclosure, closed at first.
      expect(html.match(/<details/g)).toHaveLength(4);
      expect(html).not.toMatch(/<details[^>]* open/);
      expect(html).toContain("Bands 8–9");
      expect(html).toContain("Bands 1–3");
      expect(html).toMatch(/<textarea[^>]*maxLength="2000"/);
      expect(html).toContain(">Save assessment</button>");
    },
  );

  it("calls every rating the learner's own estimate, with no average and no overall band", () => {
    const html = renderSection({ assessments: [saved("a1", now.toISOString())] });
    expect(html).toContain("your own estimate");
    expect(html).not.toMatch(/band score|average|overall band/i);
    expect(page({ status: "completed", completedAt: at })).not.toMatch(/band score/i);
  });

  it.each(["draft", "completed"] as const)(
    "can be filled in for an attempt that is %s",
    (status) => {
      expect(page({ status, completedAt: status === "completed" ? at : null })).toContain(
        ">Save assessment</button>",
      );
    },
  );

  it("lists an archived attempt's ratings, but offers no form", () => {
    const html = renderSection({ canAssess: false, assessments: [saved("a1", now.toISOString())] });
    expect(html).not.toMatch(/<(form|select|textarea|button)\b/);
    expect(html).toContain("This attempt is archived");
    expect(html).toContain("Assessment 1 (latest)");
    expect(page({ status: "archived", completedAt: at })).not.toContain("Save assessment");
  });

  it("lists earlier assessments newest first, numbered from the first, with their notes", () => {
    const html = renderSection({
      assessments: [
        saved("new", "2026-12-20T09:00:00Z", "Better paragraphs."),
        saved("old", "2026-12-17T09:00:00Z"),
      ],
    });
    expect(html).toContain("Your assessments");
    const items = html.match(/<li>[\s\S]*?<\/li>/g)!;
    expect(items).toHaveLength(2);
    expect(items[0]).toContain("Assessment 2 (latest)");
    expect(items[0]).toContain("Saved less than a day ago");
    expect(items[0]).toContain("Better paragraphs.");
    expect(items[1]).toContain("Assessment 1<");
    expect(items[1]).toContain("Saved 3 days ago");
    expect(items[0]).toMatch(/Task Achievement<\/dt><dd[^>]*>6</);
    expect(items[0]).toMatch(/Lexical Resource<\/dt><dd[^>]*>5</);
  });

  it("says when there are none yet, or when they couldn't be read", () => {
    expect(renderSection()).toContain("You haven’t assessed this attempt yet.");
    const failed = renderSection({ assessments: null });
    expect(failed).toContain("Your earlier assessments aren’t available right now");
    expect(failed).toContain("You can still save a new one.");
    expect(failed).toContain(">Save assessment</button>");
    expect(failed).not.toContain("You haven’t assessed");
  });

  it("has nothing to announce in the first HTML", () => {
    const statuses = [...renderSection().matchAll(/<p role="status"[^>]*>([\s\S]*?)<\/p>/g)];
    expect(statuses.map(([, message]) => message)).toEqual([""]);
  });
});
