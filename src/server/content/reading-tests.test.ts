import { describe, expect, it } from "vitest";

import { testFilesWith } from "../../../test/reading-fixture";

import { formatIssue, validateContent } from "./validate";

type Mutate = NonNullable<Parameters<typeof testFilesWith>[0]>;

const issuesAfter = (mutate?: Mutate) => validateContent(testFilesWith(mutate)).issues;

describe("full practices", () => {
  it("accepts three passages with 40 questions, also as drafts", () => {
    expect(issuesAfter()).toEqual([]);
    expect(
      issuesAfter(({ test, passages }) => {
        test.status = "draft";
        passages["reading-port"]!.status = "draft";
      }),
    ).toEqual([]);
  });

  it.each<[string, Mutate, RegExp]>([
    [
      "a missing passage",
      ({ test }) => void (test.passages[1] = "reading-none"),
      /unknown passage/,
    ],
    ["two passages", ({ test }) => void test.passages.pop(), /passages/],
    [
      "the same passage twice",
      ({ test }) => void (test.passages[1] = "reading-port"),
      /already in "reading-test-harbours"/,
    ],
    [
      "39 questions",
      ({ passages }) => void passages["reading-quay"]!.groups[0].questions.pop(),
      /have 39 questions together; a test has 40/,
    ],
    [
      "too few words",
      ({ passages }) => {
        for (const data of Object.values(passages)) {
          data.paragraphs = data.paragraphs.map((text: string) => text.replaceAll(" more", ""));
        }
      },
      /words together; a test has 2150 to 2750/,
    ],
    [
      "a hard passage first",
      ({ passages }) => void (passages["reading-port"]!.difficulty = "advanced"),
      /get easier/,
    ],
    [
      "a published test with a draft",
      ({ passages }) => void (passages["reading-dock"]!.status = "draft"),
      /"reading-dock" is not published/,
    ],
    ["another ID", ({ test }) => void (test.id = "reading-harbours"), /must start with/],
  ])("refuses %s", (_, mutate, message) => {
    expect(issuesAfter(mutate).map(formatIssue).join("\n")).toMatch(message);
  });
});
