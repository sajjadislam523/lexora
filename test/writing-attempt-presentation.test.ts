import { describe, expect, it } from "vitest";

import { rowToFocusAfterDelete } from "@/components/lexora/deletable-attempts";
import {
  activityText,
  attemptName,
  attemptStatusLabel,
  deleteAttemptLabel,
  deleteAttemptWarning,
  historyAttemptDetails,
  latestEstimateText,
  recentAttemptDetails,
  taskLabel,
  wordsText,
} from "@/features/writing/attempt-presentation";
import { DAY_MS } from "@/learning/scheduler";
import { timedText } from "@/writing/timer";

const NOW = new Date("2026-12-15T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);

describe("an attempt row's words", () => {
  it("names the task", () => {
    expect(taskLabel("task_1")).toBe("Task 1");
    expect(taskLabel("task_2")).toBe("Task 2");
  });

  it("names the status, never as “Draft”", () => {
    expect(attemptStatusLabel("draft")).toBe("In progress");
    expect(attemptStatusLabel("completed")).toBe("Completed");
  });

  it.each([
    [0, "Nothing written yet"],
    [1, "1 word"],
    [180, "180 words"],
    [1200, "1,200 words"],
  ])("counts %i words", (count, text) => {
    expect(wordsText(count)).toBe(text);
  });
});

describe("when the learner last worked on it", () => {
  const edited = (updatedAt: Date) =>
    activityText({ status: "draft", completedAt: null, updatedAt }, NOW);

  it.each([
    ["now", 0, "Edited less than a day ago"],
    ["just under a day", DAY_MS - 1, "Edited less than a day ago"],
    ["exactly a day", DAY_MS, "Edited 1 day ago"],
    ["just under two days", 2 * DAY_MS - 1, "Edited 1 day ago"],
    ["three days", 3 * DAY_MS, "Edited 3 days ago"],
  ])("%s", (_, elapsed, text) => {
    expect(edited(ago(elapsed))).toBe(text);
  });

  it("treats a time slightly ahead of the app's clock as now", () => {
    expect(edited(ago(-5_000))).toBe("Edited less than a day ago");
  });

  it("counts a finished attempt from when it was completed", () => {
    const attempt = {
      status: "completed" as const,
      completedAt: ago(4 * DAY_MS),
      updatedAt: ago(DAY_MS),
    };
    expect(activityText(attempt, NOW)).toBe("Completed 4 days ago");
  });
});

describe("how long the timer ran", () => {
  it.each([
    [0, "Not timed"],
    [1, "Timed for less than a minute"],
    [59, "Timed for less than a minute"],
    [60, "Timed for 1 minute"],
    [119, "Timed for 1 minute"],
    [120, "Timed for 2 minutes"],
    [2_280, "Timed for 38 minutes"],
    [3_599, "Timed for 59 minutes"],
    [3_600, "Timed for 1 hour"],
    [3_660, "Timed for 1 hour 1 minute"],
    [3_900, "Timed for 1 hour 5 minutes"],
    [7_200, "Timed for 2 hours"],
    [2_147_483_646, "Timed for 596,523 hours 14 minutes"],
  ])("reads %i seconds as “%s”, in whole minutes rounded down", (seconds, text) => {
    expect(timedText(seconds)).toBe(text);
  });
});

describe("an attempt row's lines", () => {
  const attempt = {
    taskType: "task_2" as const,
    wordCount: 270,
    status: "draft" as const,
    completedAt: null,
    startedAt: ago(12 * DAY_MS),
    updatedAt: ago(3 * DAY_MS),
    elapsedSeconds: 2_280,
  };

  it("are one on the Writing Lab's page, as before", () => {
    expect(recentAttemptDetails(attempt, NOW)).toEqual(["Task 2 · 270 words · Edited 3 days ago"]);
  });

  it("are two in the history: the task, words and time, then when it started and changed", () => {
    expect(historyAttemptDetails(attempt, NOW)).toEqual([
      "Task 2 · 270 words · Timed for 38 minutes",
      "Started 12 days ago · Edited 3 days ago",
    ]);
  });

  it("say when a finished attempt was completed", () => {
    const completed = { ...attempt, status: "completed" as const, completedAt: ago(5 * DAY_MS) };
    expect(historyAttemptDetails(completed, NOW)[1]).toBe(
      "Started 12 days ago · Completed 5 days ago",
    );
  });

  it("read well for an attempt just started and never timed", () => {
    const fresh = { ...attempt, wordCount: 0, elapsedSeconds: 0, startedAt: NOW, updatedAt: NOW };
    expect(historyAttemptDetails(fresh, NOW)).toEqual([
      "Task 2 · Nothing written yet · Not timed",
      "Started less than a day ago · Edited less than a day ago",
    ]);
  });
});

describe("deleting an attempt (P9.9c)", () => {
  const attempt = { title: null, promptTitle: "Working from home", startedAt: ago(12 * DAY_MS) };

  it("names the attempt by its own title, else its prompt's", () => {
    expect(attemptName(attempt)).toBe("Working from home");
    expect(attemptName({ ...attempt, title: "Second go" })).toBe("Second go");
  });

  it.each([
    [attempt, "Delete “Working from home”, started 12 days ago"],
    [{ ...attempt, title: "Second go" }, "Delete “Second go”, started 12 days ago"],
    [
      { ...attempt, startedAt: ago(60_000) },
      "Delete “Working from home”, started less than a day ago",
    ],
    [
      { ...attempt, startedAt: ago(DAY_MS + 60_000) },
      "Delete “Working from home”, started 1 day ago",
    ],
  ])("names the button after the attempt and when it started: %#", (named, label) => {
    expect(deleteAttemptLabel(named, NOW)).toBe(label);
  });

  it("says what goes, and that it can't come back", () => {
    expect(deleteAttemptWarning(attempt, NOW)).toBe(
      "“Working from home”, started 12 days ago, and everything saved with it will be deleted. You can’t undo this.",
    );
  });

  it.each([
    [["a", "b", "c"], "b", "c"],
    [["a", "b", "c"], "c", "b"],
    [["a", "b", "c"], "a", "b"],
    [["a"], "a", null],
    [["a", "b"], "z", null],
  ])(
    "moves the keyboard from a deleted row to the next, else the one before: %j without %s",
    (ids, id, next) => {
      expect(rowToFocusAfterDelete(ids, id)).toBe(next);
    },
  );
});

describe("the latest estimate line (P10.7c)", () => {
  const latest = {
    taskAchievementResponse: 7,
    coherenceCohesion: 6,
    lexicalResource: 6,
    grammarAccuracy: 5,
    createdAt: ago(3 * DAY_MS),
  };

  it("names Task 1's first criterion Task Achievement", () => {
    expect(latestEstimateText(latest, "task_1", NOW)).toBe(
      "Your latest estimate, 3 days ago: Task Achievement 7 · Coherence and Cohesion 6 · Lexical Resource 6 · Grammatical Range and Accuracy 5",
    );
  });

  it("names Task 2's first criterion Task Response, and never averages", () => {
    const line = latestEstimateText({ ...latest, createdAt: NOW }, "task_2", NOW);
    expect(line).toBe(
      "Your latest estimate, less than a day ago: Task Response 7 · Coherence and Cohesion 6 · Lexical Resource 6 · Grammatical Range and Accuracy 5",
    );
    expect(line).not.toMatch(/6\.0|average|overall/i);
  });

  it("is the history's third line only when there is one", () => {
    const attempt = {
      taskType: "task_1" as const,
      wordCount: 180,
      status: "draft" as const,
      completedAt: null,
      updatedAt: ago(DAY_MS),
      startedAt: ago(DAY_MS),
      elapsedSeconds: 0,
    };
    expect(historyAttemptDetails(attempt, NOW)).toHaveLength(2);
    expect(historyAttemptDetails(attempt, NOW, latest)[2]).toBe(
      latestEstimateText(latest, "task_1", NOW),
    );
  });
});
