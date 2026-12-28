import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SpeakingAttemptPage, { generateMetadata } from "@/app/(app)/speaking/attempts/[id]/page";
import SpeakingHistoryLoading from "@/app/(app)/speaking/history/loading";
import SpeakingHistoryPage from "@/app/(app)/speaking/history/page";
import {
  deleteAttemptLabel,
  deleteAttemptWarning,
  historyAttemptDetails,
} from "@/features/speaking/attempt-presentation";
import { requireSession } from "@/server/auth/session";
import {
  getSpeakingAttemptWithQuestion,
  countSpeakingAttempts,
  listAnswersToQuestion,
  listSpeakingAttempts,
  type AttemptedQuestion,
  type SpeakingAttempt,
  type SpeakingAttemptSummary,
} from "@/server/repositories/speaking-attempts";
import { listSpeakingModelAnswers } from "@/server/repositories/speaking-model-answers";
import { usedExpressions } from "@/server/speaking/used-expressions";

vi.mock("@/language", () => ({ languageContent: { getSenseSummaries: vi.fn(async () => []) } }));
vi.mock("@/server/repositories/speaking-model-answers", () => ({
  listSpeakingModelAnswers: vi.fn(),
}));
vi.mock("@/server/speaking/used-expressions", () => ({ usedExpressions: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/speaking-attempts", () => ({
  getSpeakingAttemptWithQuestion: vi.fn(),
  countSpeakingAttempts: vi.fn(),
  listAnswersToQuestion: vi.fn(),
  listSpeakingAttempts: vi.fn(),
}));

/** One saved answer, and the history of them all (P11.8). */
const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const DAY = 24 * 60 * 60 * 1000;
const attempt: SpeakingAttempt = {
  id: ID,
  userId: "learner",
  questionId: "part-2-trip",
  transcript: null,
  audioStorageType: "indexeddb",
  audioStorageKey: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  durationSeconds: 80,
  fluencyRating: 6,
  vocabularyRating: 7,
  grammarRating: 6,
  pronunciationRating: 5,
  notes: "Too many pauses.",
  createdAt: new Date(Date.now() - 4 * DAY),
  updatedAt: new Date(Date.now() - 1.5 * DAY),
};
const question: AttemptedQuestion = {
  id: "part-2-trip",
  part: "part_2",
  topic: "transport",
  difficulty: "beginner",
  question: "Describe a trip.",
  cueCardPoints: ["where you went"],
  status: "published",
};
const answer = { ...attempt, number: 1 };
const summary = { ...attempt, part: question.part, question: question.question };
const props = { params: Promise.resolve({ id: ID }) } as never;
const attemptPage = async () => renderToStaticMarkup(await SpeakingAttemptPage(props));
const historyPage = async (query = {}) =>
  renderToStaticMarkup(
    await SpeakingHistoryPage({ searchParams: Promise.resolve(query) } as never),
  );

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(getSpeakingAttemptWithQuestion).mockReset().mockResolvedValue({ attempt, question });
  vi.mocked(listAnswersToQuestion)
    .mockReset()
    .mockResolvedValue({ answers: [answer], total: 1 });
  vi.mocked(usedExpressions).mockReset().mockResolvedValue({ offered: 0, used: [] });
  vi.mocked(listSpeakingModelAnswers).mockReset().mockResolvedValue([]);
  vi.mocked(listSpeakingAttempts).mockReset().mockResolvedValue([summary]);
  vi.mocked(countSpeakingAttempts).mockReset().mockResolvedValue(1);
});

describe("an attempt's page", () => {
  it("shows the question, the ratings and the notes, and never the learner's ID", async () => {
    const html = await attemptPage();
    expect(getSpeakingAttemptWithQuestion).toHaveBeenCalledWith("learner", ID);
    for (const text of ["Describe a trip.", "where you went", "Saved 4 days ago"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("Loading your recording…");
    expect(html).toMatch(/name="pronunciationRating"[\s\S]*?<option value="5" selected="">/);
    expect(html).toContain("Too many pauses.");
    expect(html).toContain("not an official score");
    expect(html).toMatch(/href="\/speaking\/questions\/part-2-trip"[^>]*>Practise this question/);
    expect(html).not.toContain(">learner<");
    expect((await generateMetadata(props)).title).toBe("Your attempt: Describe a trip.");
  });

  it("works without a recording, and for a question no longer published", async () => {
    vi.mocked(getSpeakingAttemptWithQuestion).mockResolvedValue({
      attempt: { ...attempt, audioStorageType: null, audioStorageKey: null, durationSeconds: 0 },
      question: { ...question, status: "retired" },
    });
    const html = await attemptPage();
    expect(html).toContain("You saved this attempt without a recording.");
    expect(html).toContain("no longer in the library");
    expect(html).not.toContain("/speaking/questions/");
  });

  it("is a 404 when the learner has no such attempt", async () => {
    vi.mocked(getSpeakingAttemptWithQuestion).mockResolvedValue(null);
    await expect(attemptPage()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("says so when it can't be read, without the reason", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(getSpeakingAttemptWithQuestion).mockRejectedValue(new Error("secret"));
    const html = await attemptPage();
    expect(html).toContain("This attempt isn’t available right now");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });

  it("compares the answers to its question, and quotes only the one before (Phase 23)", async () => {
    const other = (number: number, transcript: string | null) => ({
      ...answer,
      id: `other-${number}`,
      number,
      transcript,
    });
    vi.mocked(listAnswersToQuestion).mockResolvedValue({
      answers: [
        other(14, "Newest words of all."),
        { ...answer, number: 13, durationSeconds: 0, transcript: "One two three." },
        other(12, "What I said before."),
        { ...other(11, "  "), fluencyRating: null },
      ],
      total: 14,
    });
    const html = (await attemptPage()).replaceAll("<!-- -->", "");
    expect(listAnswersToQuestion).toHaveBeenCalledExactlyOnceWith("learner", "part-2-trip", ID, 10);
    expect(html).toContain("Showing 4 of your 14 answers.");
    expect(html).toContain("Answer 13 (this one)");
    expect(html).toMatch(/href="\/speaking\/attempts\/other-14"[^>]*>Answer 14</);
    expect(html).toMatch(/>3<\/td>/);
    expect(html).toContain("No transcript");
    expect(html).toContain("Not rated");
    expect(html).toContain("What you said in answer 12");
    expect(html).toContain("What I said before.");
    expect(html).not.toContain("Newest words of all.");
  });

  it("shows no comparison for a single answer, and works when the others can't be read", async () => {
    expect(await attemptPage()).not.toContain("Your answers to this question");
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(listAnswersToQuestion).mockRejectedValue(new Error("secret"));
    const html = await attemptPage();
    expect(html).toContain("Your other answers aren’t available right now");
    expect(html).toContain("Too many pauses.");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });

  it("shows the useful expressions in the saved transcript (Phase 26)", async () => {
    const transcript = "We went by public transport.";
    vi.mocked(getSpeakingAttemptWithQuestion).mockResolvedValue({
      attempt: { ...attempt, transcript },
      question,
    });
    const term = {
      senseId: "public-transport.travel",
      term: "public transport",
      meaning: "Buses and trains.",
      href: "/language/public-transport",
      times: 2,
      excerpt: { text: transcript, start: 11, end: 27 },
    };
    vi.mocked(usedExpressions).mockResolvedValue({ offered: 20, used: [term] });
    const html = await attemptPage();
    expect(vi.mocked(usedExpressions).mock.calls[0]!.slice(0, 2)).toEqual([transcript, question]);
    expect(html).toContain("Expressions you used");
    expect(html).toMatch(/href="\/language\/public-transport" target="_blank"/);
    expect(html).toContain("twice");
    expect(html).toMatch(/We went by <mark[^>]*>public transport<\/mark>\./);

    vi.mocked(usedExpressions).mockResolvedValue({ offered: 20, used: [] });
    expect(await attemptPage()).toContain("None this time.");
  });

  it("shows Lexora's model answer closed, without a band (Phase 28)", async () => {
    vi.mocked(listSpeakingModelAnswers).mockResolvedValue([
      {
        id: "part-2-trip-by-boat",
        content: "Last spring I took a boat.\n\nIt was slow, but lovely.",
        intro: "This answer keeps to one trip.",
        annotations: [
          { id: "but", phrase: "slow, but lovely", kind: "grammar", note: "A short contrast." },
        ],
        status: "published",
      },
    ]);
    const html = await attemptPage();
    expect(listSpeakingModelAnswers).toHaveBeenCalledWith("part-2-trip", { includeDrafts: false });
    const section = html.slice(html.indexOf('aria-labelledby="model-answers-title"'));
    expect(section).toMatch(/<details(?![^>]* open)[^>]*>/);
    for (const text of ["Last spring I took a boat.", "slow, but lovely", "A short contrast."]) {
      expect(section).toContain(text);
    }
    expect(section).not.toContain("estimate");
    expect(section).not.toContain("before you finish");
    expect(html).not.toContain(">Draft<");
  });

  it("says when there is no model answer, and works when they can't be read", async () => {
    expect(await attemptPage()).toContain("No model answer for this question yet.");
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(listSpeakingModelAnswers).mockRejectedValue(new Error("secret"));
    const html = await attemptPage();
    expect(html).toContain("Model answers aren’t available right now");
    expect(html).toContain("Practise this question");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });

  it("shows no expressions without a transcript, and works when they can't be read", async () => {
    expect(await attemptPage()).not.toContain("Expressions you used");
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(usedExpressions).mockRejectedValue(new Error("secret"));
    const html = await attemptPage();
    expect(html).toContain("The expressions aren’t available right now");
    expect(html).toContain("Too many pauses.");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValue(new Error("to sign-in"));
    await expect(attemptPage()).rejects.toThrow("to sign-in");
    await expect(historyPage()).rejects.toThrow("to sign-in");
    expect(getSpeakingAttemptWithQuestion).not.toHaveBeenCalled();
    expect(listSpeakingAttempts).not.toHaveBeenCalled();
  });
});

describe("the history", () => {
  it("lists each attempt with its estimates and a delete button", async () => {
    const html = await historyPage();
    expect(listSpeakingAttempts).toHaveBeenCalledExactlyOnceWith("learner", {
      limit: 20,
      offset: 0,
    });
    expect(html).not.toContain("Pagination");
    expect(html).toMatch(new RegExp(`href="/speaking/attempts/${ID}"[^>]*>Describe a trip\\.`));
    expect(html).toContain("Your estimates: fluency 6, vocabulary 7, grammar 6, pronunciation 5");
    expect(html).toContain(
      'aria-label="Delete “Describe a trip.”, saved 4 days ago, 1 minute 20 seconds recorded"',
    );
  });

  it("says where to start when there are none, and offers to try again after a failure", async () => {
    vi.mocked(listSpeakingAttempts).mockResolvedValue([]);
    expect(await historyPage()).toContain("No attempts yet");
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(listSpeakingAttempts).mockRejectedValue(new Error("down"));
    expect(await historyPage()).toMatch(/href="\/speaking\/history"[^>]*>Try again</);
    log.mockRestore();
  });

  it("shows a page at a time, and the last page for one past the end (P13.6)", async () => {
    vi.mocked(countSpeakingAttempts).mockResolvedValue(41);
    const html = await historyPage({ page: "2" });
    expect(listSpeakingAttempts).toHaveBeenCalledWith("learner", { limit: 20, offset: 20 });
    expect(html).toContain("Page 2 of 3");
    expect(html).toMatch(/aria-label="Previous page, page 1 of 3"[^>]*href="\/speaking\/history"/);
    expect(html).toContain('href="/speaking/history?page=3"');
    expect(await historyPage({ page: "9" })).toContain("Page 3 of 3");
    expect(listSpeakingAttempts).toHaveBeenLastCalledWith("learner", { limit: 20, offset: 40 });
  });

  it("doesn't say there are no attempts while other pages have some", async () => {
    vi.mocked(countSpeakingAttempts).mockResolvedValue(21);
    vi.mocked(listSpeakingAttempts).mockResolvedValue([]);
    const html = await historyPage({ page: "2" });
    expect(html).toContain("You’ve deleted every attempt on this page.");
    expect(html).not.toContain("No attempts yet");
  });

  it("shows its header while it loads", () => {
    const html = renderToStaticMarkup(SpeakingHistoryLoading());
    expect(html).toContain("Attempt history");
    expect(html).toContain("Loading your attempt history…");
  });
});

describe("a history row's words", () => {
  const now = new Date(attempt.updatedAt.getTime() + 1.5 * DAY);
  const row: SpeakingAttemptSummary = summary;

  it("says when it was saved, and changed if later", () => {
    expect(historyAttemptDetails(row, now)).toEqual([
      "Part 2 · 1 minute 20 seconds recorded",
      "Saved 4 days ago · Changed 1 day ago",
      "Your estimates: fluency 6, vocabulary 7, grammar 6, pronunciation 5",
    ]);
    const unrated = { ...row, updatedAt: row.createdAt, durationSeconds: 0, fluencyRating: null };
    expect(historyAttemptDetails(unrated, now)).toEqual([
      "Part 2 · No recording",
      "Saved 4 days ago",
    ]);
  });

  it("warns that a recording goes too, only when there is one", () => {
    expect(deleteAttemptWarning(row, now)).toContain("with its recording in this browser");
    expect(deleteAttemptWarning({ ...row, durationSeconds: 0 }, now)).not.toContain("recording");
    expect(deleteAttemptLabel({ ...row, durationSeconds: 0 }, now)).toContain("no recording");
  });
});

describe("no loading file above a Speaking page that answers 404 or redirects", () => {
  // It would send the status as 200 before the page can answer (ARCHITECTURE.md §11).
  const speaking = path.join(process.cwd(), "src/app/(app)/speaking");
  it("has one only above the history, which does neither", () => {
    const loading = readdirSync(speaking, { recursive: true })
      .map((file) => String(file).replaceAll("\\", "/"))
      .filter((file) => /(^|\/)loading\.(tsx|ts|jsx|js)$/.test(file));
    expect(loading).toEqual(["history/loading.tsx"]);
    for (const file of ["attempts/[id]/page.tsx", "questions/[id]/page.tsx"]) {
      expect(existsSync(path.join(speaking, file)), file).toBe(true);
    }
    expect(readFileSync(path.join(speaking, "history/page.tsx"), "utf8")).not.toMatch(
      /from "next\/navigation"/,
    );
  });
});
