import { existsSync } from "node:fs";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ReadingNotFound from "@/app/(app)/reading/not-found";
import ReadingPage from "@/app/(app)/reading/page";
import ReadingPassagePage, { generateMetadata } from "@/app/(app)/reading/passages/[id]/page";
import ReadingHistoryPage from "@/app/(app)/reading/history/page";
import ReadingAttemptPage from "@/app/(app)/reading/attempts/[id]/page";
import { SavedLanguageProvider } from "@/components/language/saved-language";
import { emptyText } from "@/features/reading/attempt-presentation";
import { RecentAttempts } from "@/features/reading/recent-attempts";
import { languageContent } from "@/language";
import { requireSession } from "@/server/auth/session";
import {
  countReadingAttempts,
  getOpenReadingAttempt,
  getReadingAttemptWithPassage,
  listReadingAttempts,
  type ReadingAttemptSummary,
  type ReadingResult,
} from "@/server/repositories/reading-attempts";
import {
  getReadingPassage,
  listReadingPassages,
  type ReadingPassage,
} from "@/server/repositories/reading-passages";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/reading-attempts", () => ({
  countReadingAttempts: vi.fn(),
  getOpenReadingAttempt: vi.fn(),
  getReadingAttemptWithPassage: vi.fn(),
  listReadingAttempts: vi.fn(),
}));
vi.mock("@/language", () => ({ languageContent: { getSenseSummaries: vi.fn() } }));
vi.mock("@/server/repositories/reading-passages", () => ({
  getReadingPassage: vi.fn(),
  listReadingPassages: vi.fn(),
}));

/** The Reading Lab's page, a passage's page (P31.2) and an open attempt's (P31.3). */
const passage: ReadingPassage = {
  id: "reading-harbour",
  title: "The harbour",
  summary: "How a harbour became a museum.",
  topic: "transport",
  difficulty: "intermediate",
  suggestedMinutes: 20,
  status: "published",
  questionCount: 3,
  opinion: false,
  paragraphs: [Array(740).fill("word").join(" ")],
  groups: [
    { type: "true_false_not_given", questions: [{ id: "a", statement: "It opened in spring." }] },
    {
      type: "sentence_completion",
      maxWords: 2,
      questions: [
        { id: "b", sentence: "The lamp was ___." },
        { id: "c", sentence: "The pier is a ___." },
      ],
    },
  ],
};
const props = (id = passage.id) =>
  ({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }) as never;
const lab = async () => renderToStaticMarkup(await ReadingPage());
const page = async (id?: string) => renderToStaticMarkup(await ReadingPassagePage(props(id)));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(listReadingPassages).mockReset().mockResolvedValue([passage]);
  vi.mocked(getReadingPassage).mockReset().mockResolvedValue(passage);
  vi.mocked(getOpenReadingAttempt).mockReset().mockResolvedValue(null);
  vi.mocked(getReadingAttemptWithPassage).mockReset();
  vi.mocked(listReadingAttempts)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
});

describe("the Reading Lab's page", () => {
  it("lists each passage with what it asks for, opening its page", async () => {
    const html = await lab();
    expect(html).toMatch(/<a [^>]*href="\/reading\/passages\/reading-harbour"[^>]*>The harbour</);
    for (const text of [passage.summary, "Transport", "3 questions · about 20 minutes"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('data-slot="draft-badge"');
    expect(listReadingPassages).toHaveBeenCalledExactlyOnceWith({ includeDrafts: false });
  });

  it("sends the passages before the learner's own attempts are read", async () => {
    expect(await lab()).toContain("Loading your recent attempts…");
    expect(listReadingAttempts).toHaveBeenCalledExactlyOnceWith("learner", { limit: 5 });
  });

  it("lists attempts by how far they got", () => {
    const now = new Date("2026-12-29T12:00:00Z");
    const open: ReadingAttemptSummary = {
      id: "one",
      sitting: false,
      attemptIds: ["one"],
      title: "The harbour",
      correctCount: null,
      correctInTime: null,
      questionCount: 13,
      answered: 4,
      elapsedSeconds: 0,
      checkedAt: null,
      startedAt: now,
      updatedAt: new Date("2026-12-26T12:00:00Z"),
    };
    const checked = { ...open, id: "two", checkedAt: open.updatedAt, correctCount: 9 };
    const html = renderToStaticMarkup(RecentAttempts({ attempts: [open, checked], now }));
    expect(html).toContain("4 of 13 answered · Edited 3 days ago");
    expect(html).toContain("9 of 13 correct · Checked 3 days ago");
    expect(html).toContain('href="/reading/attempts/two"');
    expect(renderToStaticMarkup(RecentAttempts({ attempts: [], now }))).toContain(
      "No attempts yet",
    );
    expect(renderToStaticMarkup(RecentAttempts({ attempts: null, now }))).toContain('role="alert"');
  });

  it("labels a draft", async () => {
    vi.mocked(listReadingPassages).mockResolvedValue([{ ...passage, status: "draft" }]);
    expect(await lab()).toContain('data-slot="draft-badge"');
  });

  it("says when there are none, and when they can't be read", async () => {
    vi.mocked(listReadingPassages).mockResolvedValueOnce([]);
    expect(await lab()).toContain("No passages yet");
    vi.mocked(listReadingPassages).mockRejectedValueOnce(new Error("down"));
    const html = await lab();
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/href="\/reading"[^>]*>Try again</);
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValue(new Error("to sign-in"));
    await expect(ReadingPage()).rejects.toThrow("to sign-in");
    await expect(ReadingPassagePage(props())).rejects.toThrow("to sign-in");
    await expect(generateMetadata(props())).rejects.toThrow("to sign-in");
    expect(listReadingPassages).not.toHaveBeenCalled();
    expect(getReadingPassage).not.toHaveBeenCalled();
  });
});

describe("a passage's page", () => {
  it("says what the passage asks for", async () => {
    const html = await page();
    expect(html).toMatch(/<h1[^>]*>The harbour<\/h1>/);
    expect(html).toContain("True / False / Not Given, 1 question<");
    expect(html).toContain("Sentence completion, 2 questions<");
    expect(html).toContain("About 750 words");
    expect(await generateMetadata(props())).toEqual({ title: "The harbour" });
  });

  it("starts an attempt, or continues the open one", async () => {
    expect(await page()).toContain("Start an attempt");
    vi.mocked(getOpenReadingAttempt).mockResolvedValueOnce({
      id: "open",
      answered: 2,
      updatedAt: new Date(),
    });
    const html = await page();
    expect(html).toMatch(/href="\/reading\/attempts\/open"[^>]*>Continue your attempt</);
    expect(html).toContain("2 of 3 answered · Edited less than a day ago");
    expect(html).toContain("Start another attempt");
    expect(getOpenReadingAttempt).toHaveBeenCalledWith("learner", passage.id);
  });

  it("still opens when the open attempt can't be read", async () => {
    vi.mocked(getOpenReadingAttempt).mockRejectedValueOnce(new Error("down"));
    const html = await page();
    expect(html).toContain("We couldn’t check for an attempt");
    expect(html).toContain("Start an attempt");
  });

  it("is a 404 for a passage the learner may not see", async () => {
    vi.mocked(getReadingPassage).mockResolvedValue(null);
    await expect(page("reading-none")).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("says when it can't be read, without a 404", async () => {
    vi.mocked(getReadingPassage).mockRejectedValue(new Error("down"));
    const html = await page("reading-other");
    expect(html).toContain("This passage isn’t available right now");
    expect(html).toContain('href="/reading/passages/reading-other"');
  });

  it("keeps its 404 a 404: no loading file above it", () => {
    const lab = path.join(process.cwd(), "src/app/(app)/reading");
    for (const folder of ["", "passages", "passages/[id]", "attempts", "attempts/[id]"]) {
      expect(existsSync(path.join(lab, folder, "loading.tsx")), folder).toBe(false);
    }
    expect(renderToStaticMarkup(ReadingNotFound())).toContain('href="/reading"');
  });
});

describe("an open attempt's page", () => {
  const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const attempt = {
    id: ID,
    answers: { a: "false", b: "bright red" },
    revision: 2,
    elapsedSeconds: 0,
    startedAt: new Date(),
    updatedAt: new Date(),
  };
  const open = async () => renderToStaticMarkup(await ReadingAttemptPage(props(ID)));

  it("shows the passage, every question and the saved answers", async () => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage,
      result: null,
    });
    const html = await open();
    expect(html).toContain(passage.paragraphs[0]);
    expect(html).toContain("Questions 1–1");
    expect(html).toContain("Questions 2–3");
    expect(html).toMatch(/<input[^>]*name="question-a"[^>]*checked=""[^>]*value="false"/);
    expect(html).toMatch(/<input[^>]*id="answer-b"[^>]*value="bright red"/);
    expect(html).toContain("2 of 3 answered");
    // Until React has taken over the page, a change would be lost.
    expect(html).toMatch(/<fieldset[^>]*disabled/);
    expect(getReadingAttemptWithPassage).toHaveBeenCalledWith("learner", ID);
  });

  it("offers a timer at the passage's suggested time, and doesn't start it", async () => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage,
      result: null,
    });
    const html = await open();
    expect(html.match(/aria-label="Reading timer"/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<option value="${passage.suggestedMinutes}" selected="">`));
    expect(html).toMatch(/>Start<\/span><span class="sr-only"> timer</);
  });

  const newer: ReadingPassage = {
    ...passage,
    opinion: true,
    groups: [
      { type: "yes_no_not_given", questions: [{ id: "a", statement: "Harbours matter." }] },
      {
        type: "summary_completion",
        maxWords: 2,
        title: "The harbour lamp",
        text: "The lamp was ___ and stood on a ___.",
        questions: [{ id: "b" }, { id: "c" }],
      },
    ],
  };

  it("asks for the writer's view, and has a summary's gaps in its text", async () => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt: { ...attempt, answers: { a: "no", c: "pier" } },
      sittingId: null,
      passage: newer,
      result: null,
    });
    const html = await open();
    expect(html).toContain("An opinion piece");
    expect(html).toMatch(/<input[^>]*name="question-a"[^>]*checked=""[^>]*value="no"/);
    expect(html).toContain('aria-label="Question 2: The lamp was blank and stood on a (3)."');
    expect(html).toMatch(/<input[^>]*id="answer-c"[^>]*value="pier"/);
    expect(html).toContain("2 of 3 answered");
  });

  it("shows how each of them went", async () => {
    const outcome = { correct: false, tooLong: false, reason: "So it says.", evidence: "word" };
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage: newer,
      result: {
        checkedAt: new Date(),
        correctCount: 0,
        questionCount: 3,
        expressions: [],
        questions: {
          a: { ...outcome, answer: "no", right: ["not_given"] },
          b: { ...outcome, answer: "a very bright red", tooLong: true, right: ["red"] },
          c: { ...outcome, answer: "", right: ["pier"] },
        },
      },
    });
    const html = await open();
    expect(html).toMatch(/Your answer:<\/span> No</);
    expect(html).toContain("Not Given</strong>");
    expect(html).toContain("longer than 2 words");
    expect(html).toMatch(/The lamp was (?:<!-- -->)?<span aria-hidden/);
    expect(html).toContain("stood on a (3).");
    expect(html).not.toContain("<input");
  });

  const matching: ReadingPassage = {
    ...passage,
    paragraphs: ["The harbour opened.", "It rained."],
    groups: [
      {
        type: "matching_headings",
        headings: ["Weather", "An opening", "War", "Fish"],
        questions: [
          { id: "a", paragraph: "a" },
          { id: "b", paragraph: "b" },
        ],
      },
      { type: "matching_information", questions: [{ id: "c", statement: "how wet it was" }] },
    ],
  };

  it("offers headings and paragraphs to choose from, and shows the letters", async () => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt: { ...attempt, answers: { a: "ii", c: "b" } },
      sittingId: null,
      passage: matching,
      result: null,
    });
    const html = await open();
    expect(html).toContain("List of headings");
    expect(html).toContain('<option value="ii" selected="">ii: An opening</option>');
    expect(html).toContain('<option value="b" selected="">Paragraph B</option>');
    expect(html).not.toContain(">Paragraph C</option>");
    expect(html).toMatch(/id="paragraph-a"[^>]*>.*?A<\/span>The harbour opened\./);
    expect(html.match(/>Read paragraph/g)).toHaveLength(2);
    expect(html).toContain("2 of 3 answered");
    // A passage whose questions name no paragraph has no letters.
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage,
      result: null,
    });
    expect(await open()).not.toContain('id="paragraph-a"');
  });

  it("names the heading and the paragraph in the result", async () => {
    const outcome = { correct: false, tooLong: false, reason: "So it says.", evidence: "It" };
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage: matching,
      result: {
        checkedAt: new Date(),
        correctCount: 0,
        questionCount: 3,
        expressions: [],
        questions: {
          a: { ...outcome, answer: "iii", right: ["ii"] },
          b: { ...outcome, answer: "", right: ["i"] },
          c: { ...outcome, answer: "a", right: ["b"] },
        },
      },
    });
    const html = await open();
    expect(html).toMatch(/Your answer:<\/span> iii: War</);
    expect(html).toContain("ii: An opening</strong>");
    expect(html).toMatch(/Your answer:<\/span> Paragraph A</);
    expect(html).toContain("Paragraph B</strong>");
  });

  it("says which questions are empty before checking", () => {
    expect(emptyText([])).toBe("You’ve answered every question.");
    expect(emptyText([3])).toBe("Question 3 is empty.");
    expect(emptyText([4, 7, 12])).toBe("Questions 4, 7 and 12 are empty.");
  });

  it("is a 404 for anyone else's, and says when it can't be read", async () => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValueOnce(null);
    await expect(open()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    vi.mocked(getReadingAttemptWithPassage).mockRejectedValueOnce(new Error("down"));
    expect(await open()).toContain("This attempt isn’t available right now");
  });
});

describe("a checked attempt's page", () => {
  const result: ReadingResult = {
    checkedAt: new Date(),
    correctCount: 1,
    questionCount: 3,
    expressions: [],
    questions: {
      a: {
        answer: "true",
        correct: true,
        tooLong: false,
        right: ["true"],
        reason: "The first line says so.",
        evidence: "word word",
      },
      b: {
        answer: "a very bright red",
        correct: false,
        tooLong: true,
        right: ["bright red", "vivid red"],
        reason: "The keeper chose it.",
        evidence: "word word",
      },
      c: {
        answer: "",
        correct: false,
        tooLong: false,
        right: ["museum"],
        reason: "It closed as a harbour.",
        evidence: "word word",
      },
    },
  };
  const attempt = {
    id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    answers: {},
    revision: 1,
    elapsedSeconds: 0,
    startedAt: new Date(),
    updatedAt: new Date(),
  };
  const checked = async (
    status: ReadingPassage["status"] = "published",
    expressions: ReadingResult["expressions"] = [],
  ) => {
    vi.mocked(getReadingAttemptWithPassage).mockResolvedValue({
      attempt,
      sittingId: null,
      passage: { ...passage, status, paragraphs: ["The keeper relied on it. It rang."] },
      result: { ...result, expressions },
    });
    return renderToStaticMarkup(
      createElement(SavedLanguageProvider, null, await ReadingAttemptPage(props(attempt.id))),
    );
  };

  it("shows the score, and each question's answer, reason and way to its evidence", async () => {
    const html = await checked();
    expect(html).toMatch(/<h2[^>]*>1 of 3 correct<\/h2>/);
    expect(html).toContain("the score isn’t an IELTS band");
    expect(html).toContain("Not timed · Checked less than a day ago.");
    expect(html).not.toContain("Reading timer");
    for (const [state, label] of [
      ["correct", "Correct"],
      ["wrong", "Not correct"],
      ["empty", "No answer"],
    ]) {
      expect(html).toMatch(new RegExp(`data-state="${state}".*?</svg>${label}</p>`));
    }
    expect(html).toContain("Your answer is longer than 2 words, so it’s marked wrong.");
    expect(html).toContain("bright red</strong> (or vivid red)");
    for (const { reason } of Object.values(result.questions)) expect(html).toContain(reason);
    expect(html.match(/Show in the passage/g)).toHaveLength(3);
    // Nothing left to answer or check.
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Check answers");
  });

  it("lists the passage's expressions with their meaning, sentence and save button", async () => {
    vi.mocked(languageContent.getSenseSummaries).mockResolvedValueOnce([
      {
        senseId: "rely-on.depend",
        slug: "rely-on",
        headword: "rely on",
        definition: "To need someone.",
      } as never,
    ]);
    const html = await checked("published", [{ phrase: "relied on", sense: "rely-on.depend" }]);
    expect(html).toMatch(/<h2[^>]*id="passage-expressions"/);
    expect(html).toContain('href="#passage-expressions"');
    expect(html).toMatch(/<a href="\/language\/rely-on"[^>]*target="_blank"/);
    expect(html).toContain("To need someone.");
    expect(html).toMatch(/The keeper <mark[^>]*>relied on<\/mark> it\.<\/span>/);
    expect(html).toContain("Save “rely on” to your language bank");
    expect(html).toContain("for “rely on”");
  });

  it("shows no list for a passage without expressions, and a note when they can't be read", async () => {
    expect(await checked()).not.toContain("passage-expressions");
    vi.mocked(languageContent.getSenseSummaries).mockRejectedValueOnce(new Error("down"));
    const html = await checked("published", [{ phrase: "relied on", sense: "rely-on.depend" }]);
    expect(html).toContain("The expressions aren’t available right now");
    expect(html).toContain("1 of 3 correct");
    expect(html).not.toContain('href="#passage-expressions"');
  });

  it("offers the passage again only while the learner may attempt it", async () => {
    expect(await checked()).toContain("Start this passage again");
    expect(await checked("retired")).not.toContain("Start this passage again");
  });
});

describe("the attempt history", () => {
  const row: ReadingAttemptSummary = {
    id: "one",
    sitting: false,
    attemptIds: ["one"],
    title: "The harbour",
    correctCount: 9,
    correctInTime: null,
    questionCount: 13,
    answered: 12,
    elapsedSeconds: 0,
    checkedAt: new Date(),
    startedAt: new Date(),
    updatedAt: new Date(),
  };
  const history = async (page?: string) =>
    renderToStaticMarkup(
      await ReadingHistoryPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({ page }),
      }),
    );

  it("shows the time beside the score, when the timer ran", async () => {
    vi.mocked(countReadingAttempts).mockResolvedValue(1);
    vi.mocked(listReadingAttempts).mockResolvedValue([{ ...row, elapsedSeconds: 1450 }]);
    expect(await history()).toContain("9 of 13 correct · Timed for 24 minutes · Checked");
  });

  it("lists the learner's own attempts, each with a named delete button", async () => {
    vi.mocked(countReadingAttempts).mockResolvedValue(21);
    vi.mocked(listReadingAttempts).mockResolvedValue([row]);
    const html = await history("2");
    expect(countReadingAttempts).toHaveBeenCalledWith("learner");
    expect(listReadingAttempts).toHaveBeenCalledWith("learner", { limit: 20, offset: 20 });
    expect(html).toContain('href="/reading/attempts/one"');
    expect(html).toContain(
      'aria-label="Delete “The harbour”, started less than a day ago, 9 of 13 correct"',
    );
    expect(html).toContain('href="/reading/history"');
  });

  it("lists a full practice as one row, with its score within the time when that differs", async () => {
    vi.mocked(countReadingAttempts).mockResolvedValue(1);
    const sitting = { ...row, sitting: true, correctCount: 28, questionCount: 40 };
    vi.mocked(listReadingAttempts).mockResolvedValueOnce([{ ...sitting, correctInTime: 24 }]);
    const late = await history();
    expect(late).toContain('href="/reading/sittings/one"');
    expect(late).toContain("28 of 40 correct, 24 within the time · Checked");
    vi.mocked(listReadingAttempts).mockResolvedValueOnce([{ ...sitting, correctInTime: 28 }]);
    expect(await history()).toContain("28 of 40 correct · Checked");
  });

  it("says when there are none, and when they can't be read", async () => {
    vi.mocked(countReadingAttempts).mockResolvedValue(0);
    vi.mocked(listReadingAttempts).mockResolvedValue([]);
    expect(await history()).toContain("No attempts yet");
    vi.mocked(countReadingAttempts).mockRejectedValueOnce(new Error("down"));
    expect(await history()).toContain("Your attempts aren’t available right now");
  });
});
