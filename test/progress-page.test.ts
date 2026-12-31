import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ProgressPage from "@/app/(app)/progress/page";
import { PRIMARY_NAV } from "@/components/shell/navigation";
import {
  activityRow,
  recentPracticeText,
  speakingPartText,
  writingEstimate,
  writingTaskText,
} from "@/features/progress/progress-text";
import { requireSession } from "@/server/auth/session";
import { loadProgress, type Progress } from "@/server/learning/progress";

vi.mock("@/server/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/server/learning/progress", () => ({ loadProgress: vi.fn() }));

/** The Progress page (P12.4–P12.6). What the numbers are is tested against PostgreSQL. */
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY - 1000);
const NONE: Progress = {
  recent: { reviews: 0, writing: 0, speaking: 0, reading: 0 },
  bank: null,
  mistakes: [],
  trend: null,
  writing: { tasks: [], assessments: [] },
  speaking: { parts: [], assessments: [] },
  reading: { counts: { attempts: 0, checked: 0 }, results: [] },
  activity: [{ kind: "reviewed", at: ago(40), answers: 1, correct: 0 }],
};
const writingRatings = (band: number) => ({
  taskAchievementResponse: 6,
  coherenceCohesion: band,
  lexicalResource: 6,
  grammarAccuracy: 6,
});
const assessment = {
  id: "x",
  attemptId: "w1",
  taskType: "task_2" as const,
  title: "Not enough sleep",
  ratings: writingRatings(6),
  previous: writingRatings(5),
  createdAt: ago(3),
};
const FULL: Progress = {
  recent: { reviews: 12, writing: 1, speaking: 2, reading: 3 },
  bank: [{ filter: "all", count: 4, label: "saved", href: "/bank" }],
  mistakes: [],
  trend: [
    { weeksAgo: 3, answers: 12, correct: 6 },
    { weeksAgo: 1, answers: 8, correct: 6 },
    { weeksAgo: 0, answers: 10, correct: 9 },
  ],
  writing: {
    tasks: [{ taskType: "task_2", attempts: 2, completed: 1 }],
    assessments: [assessment],
  },
  speaking: {
    parts: [{ part: "part_1", attempts: 1, recorded: 0 }],
    assessments: [
      {
        attemptId: "s1",
        part: "part_1",
        question: "Do you cook?",
        ratings: {
          fluencyRating: 6,
          vocabularyRating: 6,
          grammarRating: 6,
          pronunciationRating: 6,
        },
        previous: null,
        createdAt: ago(1),
      },
    ],
  },
  reading: {
    counts: { attempts: 3, checked: 1 },
    results: [
      {
        attemptId: "r1",
        sitting: false,
        correctInTime: null,
        title: "The harbour",
        correctCount: 9,
        questionCount: 13,
        elapsedSeconds: 1450,
        checkedAt: ago(2),
      },
    ],
  },
  activity: [{ kind: "saved", at: ago(2), meanings: 3, latest: "however" }],
};
const render = async (progress: Progress | null) => {
  vi.mocked(loadProgress).mockResolvedValue(progress);
  return renderToStaticMarkup(await ProgressPage());
};

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "learner" } } as never);
  vi.mocked(loadProgress).mockReset();
});

describe("the Progress page", () => {
  it("is in the navigation", () => {
    expect(PRIMARY_NAV.map((entry) => entry.href)).toContain("/progress");
  });

  it("shows vocabulary, Writing and Speaking, with the learner's own estimates", async () => {
    const html = await render(FULL);
    expect(loadProgress).toHaveBeenCalledWith("learner", expect.any(Date));
    expect(html).toContain(
      "12 review answers · 1 Writing attempt · 2 Speaking attempts · 3 Reading attempts",
    );
    expect(html).toContain("Task 2: 2 attempts, 1 finished");
    expect(html).toContain("Coherence and Cohesion\u00a06 (was\u00a05)");
    expect(html).toContain("Part 1: 1 attempt, 0 recorded");
    expect(html).toMatch(/href="\/writing\/attempts\/w1"/);
    expect(html).toMatch(/href="\/speaking\/attempts\/s1"/);
    expect(html).toContain("3 attempts, 1 checked");
    expect(html).toMatch(/href="\/reading\/attempts\/r1"[^>]*>The harbour</);
    expect(html).toContain("9 of 13 correct · Timed for 24 minutes · Checked 2 days ago");
    expect(html.match(/not official scores/g)).toHaveLength(2);
    expect(html).toContain("Saved 3 meanings");
    expect(html).not.toMatch(/\d%[^";]|streak|band score/i);
  });

  it("draws the trend only when there is one, and says it in words and numbers", async () => {
    const html = await render(FULL);
    expect(html.match(/<circle/g)).toHaveLength(3);
    expect(html).toContain("3 weeks ago: 6 of 12 right. Last 7 days: 9 of 10 right.");
    expect(html).toContain("<table");
    expect(await render(NONE)).not.toContain("Right answers in your reviews");
  });

  it("points to each part a learner hasn't tried", async () => {
    const html = await render(NONE);
    expect(html).toContain("No practice in this time.");
    for (const href of ["/finder", "/writing", "/speaking", "/reading"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("shows a new learner how to start", async () => {
    const html = await render(null);
    expect(html).toContain("Nothing to show yet");
    expect(html).toContain('href="/reading"');
    expect(html).not.toContain("Recent activity");
  });

  it("says when no passage is checked yet", async () => {
    const html = await render({
      ...NONE,
      reading: { counts: { attempts: 1, checked: 0 }, results: [] },
    });
    expect(html).toContain("1 attempt, 0 checked");
    expect(html).toContain("You haven’t checked an attempt yet.");
    expect(html).not.toContain("Your latest results");
  });

  it("says when it can't be read, without the reason", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue();
    vi.mocked(loadProgress).mockRejectedValue(new Error("secret"));
    const html = renderToStaticMarkup(await ProgressPage());
    expect(html).toContain("Your progress isn’t available right now");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });

  it("reads nothing for someone signed out", async () => {
    vi.mocked(requireSession).mockReset().mockRejectedValue(new Error("to sign-in"));
    await expect(ProgressPage()).rejects.toThrow("to sign-in");
    expect(loadProgress).not.toHaveBeenCalled();
  });
});

describe("Progress's words", () => {
  const now = new Date();

  it("leaves out zeros", () => {
    expect(recentPracticeText(NONE.recent)).toBeNull();
    expect(recentPracticeText({ reviews: 1, writing: 0, speaking: 1, reading: 0 })).toBe(
      "1 review answer · 1 Speaking attempt",
    );
    expect(writingTaskText({ taskType: "task_1", attempts: 1, completed: 0 })).toBe(
      "Task 1: 1 attempt, 0 finished",
    );
    expect(speakingPartText({ part: "part_3", attempts: 2, recorded: 2 })).toBe(
      "Part 3: 2 attempts, 2 recorded",
    );
  });

  it("gives the rating before only when it changed", () => {
    expect(writingEstimate({ ...assessment, previous: null }, now)[1]).not.toContain("was");
    expect(writingEstimate(assessment, now)[1]!.match(/was/g)).toHaveLength(1);
  });

  it("names each event, and where it leads", () => {
    expect(activityRow({ kind: "reviewed", at: ago(1), answers: 5, correct: 4 }, now)).toEqual({
      name: "Answered 5 review questions",
      details: "4 right · 1 day ago",
      href: "/practice",
    });
    const one = { kind: "saved" as const, at: ago(1), latest: "however" };
    expect(activityRow({ ...one, meanings: 1 }, now).details).toBe("“however” · 1 day ago");
    expect(activityRow({ ...one, meanings: 2 }, now).details).toBe(
      "“however” and 1 other · 1 day ago",
    );
    const written = { at: ago(1), attemptId: "w", taskType: "task_1" as const, title: "Buses" };
    expect(activityRow({ ...written, kind: "writing_finished" }, now)).toEqual({
      name: "Finished “Buses”",
      details: "Writing Task 1 · 1 day ago",
      href: "/writing/attempts/w",
    });
    const read = { at: ago(1), attemptId: "r", sitting: false, title: "The harbour" };
    expect(activityRow({ ...read, kind: "reading_checked" }, now)).toEqual({
      name: "Checked “The harbour”",
      details: "Reading · 1 day ago",
      href: "/reading/attempts/r",
    });
    expect(activityRow({ ...read, kind: "reading_started" }, now).name).toBe(
      "Started “The harbour”",
    );
    expect(activityRow({ ...read, sitting: true, kind: "reading_checked" }, now).href).toBe(
      "/reading/sittings/r",
    );
  });
});
