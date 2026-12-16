import { describe, expect, it } from "vitest";

import {
  activityText,
  attemptStatusLabel,
  taskLabel,
  wordsText,
} from "@/features/writing/attempt-presentation";
import { DAY_MS } from "@/learning/scheduler";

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
