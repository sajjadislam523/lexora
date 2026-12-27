import { describe, expect, it } from "vitest";

import { findLinkers, LINKER_OVERUSE_FROM, type LinkerEntry } from "./linkers";
import { tokenise } from "./tokens";

/** A few linkers as they are authored; test/writing-analysis.test.ts runs all of them. */
const linker = (
  headword: string,
  functions: LinkerEntry["functions"],
  positions: LinkerEntry["positions"],
  forms: string[] = [headword],
): LinkerEntry => ({
  senseId: `${headword.replaceAll(" ", "-")}.s`,
  headword,
  forms,
  functions,
  positions,
});

const LINKERS = [
  linker("overall", [], ["start"]),
  linker("to sum up", [], ["start"]),
  linker("however", ["contrast"], ["start", "middle", "end"]),
  linker("although", ["concession", "contrast"], ["start", "middle"], ["although", "though"]),
  linker("in addition", ["addition"], ["start", "middle"], ["in addition", "in addition to"]),
  linker("because", ["cause"], ["start", "middle"]),
  linker("since", ["cause"], ["start", "middle"]),
  linker("while", ["contrast", "concession"], ["start", "middle"], ["while", "whilst"]),
  linker("what's more", ["addition"], ["start"], ["what's more", "whats more"]),
];
const find = (text: string) => findLinkers(text, tokenise(text), LINKERS);
const texts = (text: string) =>
  find(text).flatMap((finding) => finding.occurrences.map((occurrence) => occurrence.text));

describe("finding linking words", () => {
  it("gives each one's group, exact text and place", () => {
    const text = "🎉 However, it rose. Though small, it grew; however, prices fell.";
    const found = find(text);
    expect(found.map((finding) => [finding.headword, finding.function])).toEqual([
      ["however", "contrast"],
      ["although", "concession"],
    ]);
    expect(found[0]!.occurrences.map(({ text }) => text)).toEqual(["However", "however"]);
    for (const { occurrences } of found) {
      for (const { start, end, text: used } of occurrences) {
        expect(text.slice(start, end)).toBe(used);
      }
    }
  });

  it("gives a linker without an authored function no group", () => {
    expect(find("Overall, it rose. To sum up, it rose.").map((f) => f.function)).toEqual([
      null,
      null,
    ]);
  });

  it("takes the longest form at one place", () => {
    expect(texts("In addition to buses, there are trains. In addition, there are trams.")).toEqual([
      "In addition to",
      "In addition",
    ]);
  });

  it("matches whole words only, and spelling as stored", () => {
    expect(texts("Meanwhile, howevers and sinces.")).toEqual([]);
    expect(texts("What’s more, it is WHILST you wait.")).toEqual(["What’s more", "WHILST"]);
  });

  it("doesn't join words across punctuation or a sentence", () => {
    expect(texts("They came in, addition was taught.")).toEqual([]);
    expect(texts("This is what it adds up to. Sum up the costs.")).toEqual([]);
  });

  it("counts a start-only linker only where a sentence or clause starts", () => {
    expect(texts("The overall trend was up, and the overall cost fell.")).toEqual([]);
    expect(texts("Overall, it rose. It fell; overall, it fell.")).toEqual(["Overall", "overall"]);
  });

  it.each([
    "It has risen since 1990.",
    "It has risen since the 1990s.",
    "It has risen since 12 May.",
    "It has risen since January 2001.",
    "Since then, it has risen.",
    "It has risen since last year.",
    "They waited for a while.",
    "It is worth while.",
    "They stayed because of the rain.",
  ])("finds none in %j", (text) => expect(texts(text)).toEqual([]));

  it.each([
    ["They stayed because it rained.", ["because"]],
    ["It works because, of course, it is quick.", ["because"]],
    ["it works because of course it is quick", ["because"]],
    ["Since the cost is high, people drive.", ["Since"]],
    ["They drive, since it is quick.", ["since"]],
    ["While some drive, others walk.", ["While"]],
    ["It gave him an A, while she failed.", ["while"]],
  ])("finds the linker in %j", (text, expected) => expect(texts(text)).toEqual(expected));

  it('tells "because of" from "because of course"', () => {
    const linkers = [
      linker("because", ["cause"], ["middle"]),
      linker("because of", [], ["middle"]),
    ];
    const found = (text: string) =>
      findLinkers(text, tokenise(text), linkers).map(({ headword }) => headword);
    expect(found("they stayed because of the rain")).toEqual(["because of"]);
    expect(found("it works because of course it is quick")).toEqual(["because"]);
  });

  it("says one is overused from three uses, not before", () => {
    const used = (times: number) => find("However, it rose. ".repeat(times))[0]!;
    expect(LINKER_OVERUSE_FROM).toBe(3);
    expect(used(2).overused).toBe(false);
    expect(used(3).overused).toBe(true);
    expect(used(3).occurrences).toHaveLength(3);
    // Two forms of one linker count together.
    expect(find("Though a, b. Although c, d. It rose, though.")[0]!.overused).toBe(true);
  });

  it("finds nothing in an empty draft, or without linkers", () => {
    expect(find("")).toEqual([]);
    expect(findLinkers("However", tokenise("However"), [])).toEqual([]);
  });

  it("gives the same result whatever order the linkers come in", () => {
    const text = "However, in addition to cars, though few, there are bikes. Overall, fine.";
    expect(findLinkers(text, tokenise(text), LINKERS.toReversed())).toEqual(find(text));
  });
});
