import { describe, expect, it } from "vitest";

import { bandGroupFor, CRITERIA, criterionGuide } from "./criteria";
import { ASSESSMENT_SCORE_RANGE, WRITING_TASK_TYPES } from "./schema/vocabulary";

const [LOWEST, HIGHEST] = ASSESSMENT_SCORE_RANGE;

describe("the criteria explained (P10.6)", () => {
  it("names the first criterion for each task, and shares the other three", () => {
    expect(criterionGuide("taskAchievementResponse", "task_1").name).toBe("Task Achievement");
    expect(criterionGuide("taskAchievementResponse", "task_2").name).toBe("Task Response");
    for (const criterion of CRITERIA.slice(1)) {
      expect(criterionGuide(criterion, "task_1")).toEqual(criterionGuide(criterion, "task_2"));
    }
    expect(CRITERIA.map((criterion) => criterionGuide(criterion, "task_2").name)).toEqual([
      "Task Response",
      "Coherence and Cohesion",
      "Lexical Resource",
      "Grammatical Range and Accuracy",
    ]);
  });

  it.each(
    CRITERIA.flatMap((criterion) => WRITING_TASK_TYPES.map((task) => [criterion, task] as const)),
  )("%s for %s: band groups cover 1–9 once each, from the highest down", (criterion, task) => {
    const guide = criterionGuide(criterion, task);
    expect(guide.looksAt.length).toBeGreaterThan(0);
    let expectedTop = HIGHEST;
    for (const group of guide.bands) {
      expect(group.to).toBe(expectedTop);
      expect(group.from).toBeLessThanOrEqual(group.to);
      expect(group.description.length).toBeGreaterThan(0);
      expectedTop = group.from - 1;
    }
    expect(expectedTop).toBe(LOWEST - 1);
    for (let band = LOWEST; band <= HIGHEST; band++) {
      expect(guide.bands.filter((group) => band >= group.from && band <= group.to)).toHaveLength(1);
    }
  });

  it("finds the group for a rating, and none outside 1–9", () => {
    const guide = criterionGuide("lexicalResource", "task_1");
    expect(bandGroupFor(guide, 7)).toMatchObject({ from: 6, to: 7 });
    expect(bandGroupFor(guide, 9)).toMatchObject({ from: 8, to: 9 });
    expect(bandGroupFor(guide, 0)).toBeUndefined();
    expect(bandGroupFor(guide, 10)).toBeUndefined();
  });

  it("never calls a rating an official score", () => {
    const text = JSON.stringify(
      CRITERIA.flatMap((criterion) =>
        WRITING_TASK_TYPES.map((task) => criterionGuide(criterion, task)),
      ),
    );
    expect(text).not.toMatch(/official|band score/i);
  });
});
