import { describe, expect, it } from "vitest";

import { passageLanguage } from "./passage-language";

const sense = (senseId: string, headword: string, senseLabel?: string) => ({
  senseId,
  slug: headword.replaceAll(" ", "-"),
  headword,
  senseLabel,
  definition: `The meaning of ${headword}.`,
});
const paragraphs = [
  "The town grew. In 1840 the U.S. line was, roughly, ten miles long! It relied on coal.",
  "Trade was similar elsewhere.",
];

describe("passageLanguage", () => {
  it("follows the passage, with each expression marked in its own sentence", () => {
    const found = passageLanguage(
      paragraphs,
      [
        { phrase: "similar", sense: "similar.alike" },
        { phrase: "relied on", sense: "rely-on.depend" },
        { phrase: "roughly", sense: "roughly.about" },
      ],
      [
        sense("rely-on.depend", "rely on", "need"),
        sense("roughly.about", "roughly"),
        sense("similar.alike", "similar"),
      ],
    );
    expect(found.map(({ term }) => term)).toEqual(["roughly", "rely on", "similar"]);
    expect(found[1]).toMatchObject({
      meaning: "The meaning of rely on.",
      href: "/language/rely-on#sense-depend",
      sentence: { text: "It relied on coal." },
    });
    for (const { phrase, sentence } of found) {
      expect(sentence.text.slice(sentence.start, sentence.end)).toBe(phrase);
    }
  });

  it("leaves out a meaning that isn't published any more, and words that aren't there", () => {
    expect(
      passageLanguage(
        paragraphs,
        [
          { phrase: "similar", sense: "similar.alike" },
          { phrase: "coal mine", sense: "coal.fuel" },
        ],
        [sense("coal.fuel", "coal")],
      ),
    ).toEqual([]);
  });
});
