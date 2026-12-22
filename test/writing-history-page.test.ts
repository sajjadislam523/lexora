import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import WritingHistoryPage, { metadata } from "@/app/(app)/writing/history/page";
import { DAY_MS } from "@/learning/scheduler";
import { requireSession } from "@/server/auth/session";
import {
  countWritingAttempts,
  listLatestWritingAssessments,
  listWritingAttempts,
  type WritingAttemptSummary,
} from "@/server/repositories/writing-attempts";

// The rows' delete buttons refresh the router, which exists only inside Next.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/repositories/writing-attempts", () => ({
  countWritingAttempts: vi.fn(),
  listWritingAttempts: vi.fn(),
  listLatestWritingAssessments: vi.fn(async () => []),
}));

/**
 * The history (P9.9a): every attempt of the session's learner, each opening its page and each with a
 * button that deletes it (P9.9c). The dialog it opens is checked in a browser: it renders nothing
 * until it opens.
 */
const FIRST = "0f8fad5b-d9cb-469f-a165-70867728950e";
const SECOND = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const day = (n: number) => new Date(Date.now() - n * DAY_MS - 60_000);

function summary(change: Partial<WritingAttemptSummary> = {}): WritingAttemptSummary {
  return {
    id: FIRST,
    promptId: "task-2-remote-work",
    title: null,
    revision: 4,
    status: "draft",
    startedAt: day(12),
    completedAt: null,
    elapsedSeconds: 2_280,
    wordCount: 270,
    createdAt: day(12),
    updatedAt: day(3),
    taskType: "task_2",
    promptTitle: "Working from home",
    ...change,
  };
}

const render = async (query = {}) =>
  renderToStaticMarkup(await WritingHistoryPage({ searchParams: Promise.resolve(query) } as never));
const link = (html: string, id: string) =>
  html.match(new RegExp(`<a [^>]*href="/writing/attempts/${id}"[^>]*>([\\s\\S]*?)</a>`));

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(listWritingAttempts).mockReset();
  vi.mocked(countWritingAttempts).mockReset().mockResolvedValue(2);
  vi.mocked(listLatestWritingAssessments).mockReset().mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

describe("the attempt history", () => {
  it("is titled for the browser tab", () => {
    expect(metadata.title).toBe("Writing attempt history");
  });

  it("reads the session learner's first page", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    await render();
    expect(listWritingAttempts).toHaveBeenCalledExactlyOnceWith("learner", {
      limit: 20,
      offset: 0,
    });
  });

  it("links the other pages, and shows the last one for a page past the end (P13.6)", async () => {
    vi.mocked(countWritingAttempts).mockResolvedValue(41);
    vi.mocked(listWritingAttempts).mockResolvedValue([summary()]);
    const html = await render({ page: "2" });
    expect(listWritingAttempts).toHaveBeenLastCalledWith("learner", { limit: 20, offset: 20 });
    expect(html).toContain("Page 2 of 3");
    expect(html).toMatch(/aria-label="Previous page, page 1 of 3"[^>]*href="\/writing\/history"/);
    expect(html).toContain('href="/writing/history?page=3"');
    expect(await render({ page: "9" })).toContain("Page 3 of 3");
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValueOnce(new Error("to sign-in"));
    await expect(render()).rejects.toThrow("to sign-in");
    expect(listWritingAttempts).not.toHaveBeenCalled();
  });

  it("opens each attempt, described by its two lines", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([
      summary(),
      summary({
        id: SECOND,
        elapsedSeconds: 0,
        wordCount: 0,
        startedAt: day(0),
        updatedAt: day(0),
      }),
    ]);
    const html = await render();
    const lines = (id: string) => {
      const ids = link(html, id)![0]
        .match(/aria-describedby="([^"]+)"/)![1]!
        .split(" ");
      return ids.map((each) => html.match(new RegExp(`<p id="${each}"[^>]*>([^<]*)</p>`))![1]);
    };
    expect(lines(FIRST)).toEqual([
      "Task 2 · 270 words · Timed for 38 minutes",
      "Started 12 days ago · Edited 3 days ago",
    ]);
    expect(lines(SECOND)).toEqual([
      "Task 2 · Nothing written yet · Not timed",
      "Started less than a day ago · Edited less than a day ago",
    ]);
    // In the order read: the most recently changed first.
    expect(html.indexOf(FIRST)).toBeLessThan(html.indexOf(SECOND));
  });

  it("shows a custom title, with the prompt's title under it", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([summary({ title: "Second go" })]);
    const html = await render();
    expect(link(html, FIRST)![1]).toBe("Second go");
    expect(html).toMatch(/<p class="[^"]*type-caption[^"]*">Working from home<\/p>/);
  });

  it("shows each attempt's status", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([
      summary(),
      summary({ id: SECOND, status: "completed", completedAt: day(1) }),
    ]);
    const html = await render();
    expect(html.match(/data-slot="attempt-status"/g)).toHaveLength(2);
    expect(html.match(/>(In progress|Completed)</g)).toEqual([">In progress<", ">Completed<"]);
    expect(html).toContain("Started 12 days ago · Completed 1 day ago");
  });

  it("says where to start when there are none", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    const html = await render();
    expect(html).toContain("No attempts yet");
    expect(html).toMatch(/<a [^>]*href="\/writing\/task-1"[^>]*>Task 1 prompts<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/writing\/task-2"[^>]*>Task 2 prompts<\/a>/);
  });

  it("says so when they can't be read, tries the history again, and logs only the error's name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingAttempts).mockRejectedValue(new TypeError("secret detail"));
    const html = await render();
    expect(html).toMatch(/role="alert"/);
    expect(html).toContain("Your attempts aren’t available right now");
    expect(html).toMatch(/<a [^>]*href="\/writing\/history"[^>]*>Try again<\/a>/);
    expect(log).toHaveBeenCalledExactlyOnceWith("Writing attempts failed to load", "TypeError");
    expect(html).not.toContain("secret detail");
  });

  it("leads back to the Writing Lab", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    const html = await render();
    expect(html).toMatch(/<a [^>]*href="\/writing"[^>]*>[\s\S]*?Writing Lab<\/a>/);
    expect(html).toContain("Attempt history");
  });

  describe("deleting (P9.9c)", () => {
    const buttons = (html: string) => html.match(/<button [^>]*>[\s\S]*?<\/button>/g) ?? [];
    const labelOf = (button: string) => button.match(/aria-label="([^"]*)"/)?.[1];

    it("offers to delete each attempt, after its link, with no text of its own", async () => {
      vi.mocked(listWritingAttempts).mockResolvedValue([
        summary(),
        summary({ id: SECOND, title: "Second go", startedAt: day(0), updatedAt: day(0) }),
      ]);
      const html = await render();
      const found = buttons(html);
      expect(found.map(labelOf)).toEqual([
        "Delete “Working from home”, started 12 days ago",
        "Delete “Second go”, started less than a day ago",
      ]);
      for (const button of found) {
        expect(button).toContain('type="button"');
        expect(button).toContain('aria-haspopup="dialog"');
        expect(button.replace(/<[^>]+>/g, "")).toBe("");
      }
      const at = (text: string) => html.indexOf(text);
      const order = [
        at(`href="/writing/attempts/${FIRST}"`),
        at(found[0]!),
        at(`href="/writing/attempts/${SECOND}"`),
        at(found[1]!),
      ];
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it("has an empty status line, and no dialog until one is asked for", async () => {
      vi.mocked(listWritingAttempts).mockResolvedValue([summary()]);
      const html = await render();
      expect(html).toContain('<p role="status" class="sr-only"></p>');
      expect(html).not.toContain("Delete this attempt?");
      expect(html).not.toContain("alertdialog");
    });

    it("offers none when there are no attempts, or they can't be read", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(listWritingAttempts).mockResolvedValueOnce([]);
      expect(buttons(await render())).toEqual([]);
      vi.mocked(listWritingAttempts).mockRejectedValueOnce(new TypeError("down"));
      expect(await render()).not.toContain("aria-haspopup");
    });
  });
});

describe("the latest estimate on each row (P10.7c)", () => {
  const latest = (attemptId: string, change = {}) => ({
    attemptId,
    taskAchievementResponse: 6,
    coherenceCohesion: 7,
    lexicalResource: 5,
    grammarAccuracy: 6,
    createdAt: day(2),
    ...change,
  });
  const captions = (html: string, id: string) => {
    const ids = link(html, id)![0]
      .match(/aria-describedby="([^"]+)"/)![1]!
      .split(" ");
    return ids.map((each) => html.match(new RegExp(`<p id="${each}"[^>]*>([^<]*)</p>`))![1]);
  };

  it("reads the session learner's latest estimates, for the page's attempts", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([summary(), summary({ id: SECOND })]);
    await render();
    expect(listLatestWritingAssessments).toHaveBeenCalledExactlyOnceWith("learner", [
      FIRST,
      SECOND,
    ]);
  });

  it("adds a third line to an assessed attempt only, with the task's own names", async () => {
    vi.mocked(listWritingAttempts).mockResolvedValue([
      summary(),
      summary({ id: SECOND, taskType: "task_1" }),
    ]);
    vi.mocked(listLatestWritingAssessments).mockResolvedValue([latest(FIRST)]);
    const html = await render();
    expect(captions(html, FIRST)[2]).toBe(
      "Your latest estimate, 2 days ago: Task Response 6 · Coherence and Cohesion 7 · Lexical Resource 5 · Grammatical Range and Accuracy 6",
    );
    expect(captions(html, SECOND)).toHaveLength(2);
    expect(html).not.toMatch(/average|overall band|band score/i);
  });

  it("shows the rows without them when they can't be read, and says so once", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingAttempts).mockResolvedValue([summary()]);
    vi.mocked(listLatestWritingAssessments).mockRejectedValue(new TypeError("secret detail"));
    const html = await render();
    expect(captions(html, FIRST)).toHaveLength(2);
    expect(html.match(/Your latest estimates aren’t available right now/g)).toHaveLength(1);
    expect(log).toHaveBeenCalledExactlyOnceWith("Writing assessments failed to load", "TypeError");
  });

  it("says nothing about estimates when there are no attempts", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listWritingAttempts).mockResolvedValue([]);
    vi.mocked(listLatestWritingAssessments).mockRejectedValue(new Error("down"));
    expect(await render()).not.toContain("estimates");
  });
});
