import { describe, expect, it } from "vitest";

import {
  linked,
  matchingGroups,
  newerGroups,
  PUBLISHED_PASSAGE as ID,
  readingFilesWith,
  type PassageData,
} from "../../../test/reading-fixture";

import { formatIssue, validateContent } from "./validate";

function issuesAfter(mutate: (passage: PassageData, all: Record<string, PassageData>) => void) {
  const result = validateContent(readingFilesWith((all) => mutate(all[ID]!, all)));
  return result.ok ? [] : result.issues.map(formatIssue);
}

describe("reading passages", () => {
  it("accepts useful expressions with published meanings", () => {
    expect(issuesAfter((p) => void (p.expressions = linked(p)))).toEqual([]);
  });

  it("accepts the fixtures, with the default time filled in", () => {
    const result = validateContent(readingFilesWith());
    expect(result.issues).toEqual([]);
    if (!result.ok) return;
    expect(result.content.readingPassages.map((p) => [p.id, p.suggested_minutes])).toEqual([
      ["reading-harbour", 20],
      ["reading-lighthouse", 20],
    ]);
  });

  it("accepts the types of Phase 34", () => {
    expect(issuesAfter((p) => void (p.groups = newerGroups()))).toEqual([]);
    expect(issuesAfter((p) => void (p.groups = matchingGroups()))).toEqual([]);
  });

  it.each<[string, (groups: PassageData[]) => void, RegExp]>([
    [
      "a heading that isn't in the list",
      ([h]) => void (h!.questions[0].answer = "ix"),
      /no heading "ix"/,
    ],
    ["a heading used twice", ([h]) => void (h!.questions[0].answer = "i"), /duplicate answer "i"/],
    ["two equal headings", ([h]) => void (h!.headings[5] = "War"), /duplicate heading/],
    ["one heading to spare", ([h]) => void h!.headings.pop(), /at least 2 more headings/],
    [
      "a paragraph asked about twice",
      ([h]) => void (h!.questions[1].paragraph = "a"),
      /duplicate paragraph "a"/,
    ],
    [
      "a paragraph that isn't there",
      ([, i]) => void (i!.questions[0].answer = "e"),
      /no paragraph "e"/,
    ],
    [
      "proof from another paragraph",
      ([, i]) => void (i!.questions[0].answer = "d"),
      /isn't in paragraph "d"/,
    ],
  ])("refuses %s", (_, mutate, message) => {
    const issues = issuesAfter((p) => {
      p.groups = matchingGroups();
      mutate(p.groups);
    });
    expect(issues.join("\n")).toMatch(message);
  });

  it.each<[string, (groups: PassageData[]) => void, RegExp]>([
    [
      "a view group that never uses No",
      ([views]) =>
        views!.questions.forEach((q: PassageData) => q.answer === "no" && (q.answer = "yes")),
      /has no "no" answer/,
    ],
    ["a view that is True", ([views]) => void (views!.questions[0].answer = "true"), /answer/],
    [
      "a summary with a gap too few",
      ([, summary]) => void (summary!.text = summary!.text.replace("___", "stone")),
      /has 4 gaps, written ___, for 5 questions/,
    ],
    [
      "a summary's answer over the word limit",
      ([, summary]) => void summary!.questions[0].accept.push("some grey stone"),
      /is longer than 2 words/,
    ],
    [
      "a summary's first answer that isn't in the evidence",
      ([, summary]) => void summary!.questions[0].accept.reverse(),
      /isn't in the evidence/,
    ],
    ["a summary without a title", ([, summary]) => void delete summary!.title, /title/],
  ])("refuses %s", (_, mutate, message) => {
    const issues = issuesAfter((p) => {
      p.groups = newerGroups();
      mutate(p.groups);
    });
    expect(issues.join("\n")).toMatch(message);
  });

  it.each<[string, Parameters<typeof issuesAfter>[0], RegExp]>([
    [
      "an ID without the prefix",
      (_, all) => void (all["reading-lighthouse"]!.id = "lighthouse"),
      /must start with "reading-"/,
    ],
    ["a misspelt field", (p) => void (p.sumary = "x"), /sumary/],
    [
      "a short passage",
      (p) => void (p.paragraphs = p.paragraphs.map((t: string) => t.slice(0, 200))),
      /a passage has 600 to 1000/,
    ],
    ["too few questions", (p) => void p.groups.pop(), /has 7 questions; a passage has 10 to 14/],
    [
      "a repeated question ID",
      (p) => void (p.groups[1].questions[0].id = "spring"),
      /duplicate question "spring"/,
    ],
    [
      "evidence that isn't in the passage",
      (p) => void (p.groups[0].questions[0].evidence = "It opened in May."),
      /isn't in the passage/,
    ],
    [
      "evidence found twice",
      (p) => void (p.groups[0].questions[0].evidence = "The "),
      /is in the passage \d+ times/,
    ],
    [
      "a group that never uses Not Given",
      (p) => void (p.groups[0].questions[2].answer = "true"),
      /has no "not_given" answer/,
    ],
    ["a missing option", (p) => void delete p.groups[1].questions[0].options.d, /options\.d/],
    ["two equal options", (p) => void (p.groups[1].questions[0].options.d = "The first"), /option/],
    [
      "a sentence without a gap",
      (p) => void (p.groups[2].questions[0].sentence = "No gap."),
      /needs exactly one gap/,
    ],
    [
      "an answer over the word limit",
      (p) => void p.groups[2].questions[0].accept.push("some grey stone"),
      /is longer than 2 words/,
    ],
    [
      "a first answer that isn't in the evidence",
      (p) => void p.groups[2].questions[0].accept.reverse(),
      /isn't in the evidence/,
    ],
    [
      "expressions that aren't in the passage",
      (p) => void (p.expressions = linked(p, { phrase: "very important" })),
      /expressions\[0\]\.phrase: isn't in the passage/,
    ],
    [
      "an expression found twice",
      (p) => void (p.expressions = linked(p, { phrase: "important" }, " Important, important.")),
      /is in the passage 2 times/,
    ],
    ["too few expressions", (p) => void (p.expressions = linked(p).slice(1)), /expressions/],
    [
      "the same meaning twice",
      (p) => void (p.expressions = linked(p, { sense: "crucial.essential" })),
      /duplicate sense "crucial\.essential"/,
    ],
    [
      "an unknown meaning",
      (p) => void (p.expressions = linked(p, { sense: "important.nothing" })),
      /unknown sense "important\.nothing"/,
    ],
    [
      "an expression linked to another word",
      (p) => void (p.expressions = linked(p, { phrase: "wide" })),
      /has no form of "important"/,
    ],
    ["no references", (p) => void (p.references = []), /references/],
    [
      "a published passage without a review",
      (p) => void (p.review = { author: "claude" }),
      /need a reviewer and a review date/,
    ],
    ["an unknown source", (p) => void (p.source = "nowhere"), /unknown source "nowhere"/],
    [
      "the title of another passage",
      (_, all) => void (all["reading-lighthouse"]!.title = "The Harbour"),
      /same title as/,
    ],
    [
      "a replacement on a passage in use",
      (p) => void (p.replaced_by = "reading-lighthouse"),
      /only retired passages have a replacement/,
    ],
    [
      "a replacement that is a draft",
      (p) => void Object.assign(p, { status: "retired", replaced_by: "reading-lighthouse" }),
      /is not published/,
    ],
  ])("refuses %s", (_, mutate, message) => {
    expect(issuesAfter(mutate).join("\n")).toMatch(message);
  });
});
