import { describe, expect, it } from "vitest";

import { recallTrend } from "./trend";

const week = (weeksAgo: number, answers = 5) => ({ weeksAgo, answers, correct: 3 });

describe("the recall trend", () => {
  it("is hidden below three weeks", () => {
    expect(recallTrend([])).toBeNull();
    expect(recallTrend([week(1), week(0)])).toBeNull();
    expect(recallTrend([week(2), week(1), week(0)])).toHaveLength(3);
  });

  it("leaves out weeks with too few answers, or too long ago", () => {
    expect(recallTrend([week(2), week(1, 4), week(0)])).toBeNull();
    expect(recallTrend([week(8), week(1), week(0)])).toBeNull();
  });

  it("goes from the oldest week to the latest", () => {
    expect(recallTrend([week(0), week(6), week(3)])?.map((w) => w.weeksAgo)).toEqual([6, 3, 0]);
  });
});
