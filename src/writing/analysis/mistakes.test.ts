import { describe, expect, it } from "vitest";

import { findMistakes, parsePattern, type CheckedMistake } from "./mistakes";
import { tokenise } from "./tokens";

const MISTAKES: CheckedMistake[] = [
  { id: "depend", patterns: ["depend/depends of"] },
  { id: "decrease", patterns: ["decreased of #"] },
  { id: "purpose", patterns: ["depend of purpose"] },
  { id: "information", patterns: ["informations"] },
];
const find = (text: string, mistakes = MISTAKES) =>
  findMistakes(text, tokenise(text), mistakes).map(({ id, occurrences }) => [
    id,
    ...occurrences.map((place) => {
      expect(text.slice(place.start, place.end)).toBe(place.text);
      return place.text;
    }),
  ]);

describe("a pattern", () => {
  it("is words, with choices for each", () => {
    expect(parsePattern("depend/depends of #")).toEqual({
      words: [["depend", "depends"], ["of"], ["#"]],
      commaBefore: [],
      startsSentence: false,
      beforeComma: false,
    });
    expect(parsePattern("^ in contrary ,")).toEqual({
      words: [["in"], ["contrary"]],
      commaBefore: [],
      startsSentence: true,
      beforeComma: true,
    });
    expect(parsePattern("nowadays , people is")).toMatchObject({
      words: [["nowadays"], ["people"], ["is"]],
      commaBefore: [1],
      beforeComma: false,
    });
  });

  it.each([
    "",
    " of",
    "depend  of",
    "depend/ of",
    "Depend of",
    "depend of.",
    "#1 of",
    "^",
    "^ ,",
    "in ^ contrary",
    "in, contrary",
    ", people is",
    "^ , people is",
    "nowadays , , people",
    "people , ,",
  ])("is refused when written wrongly: %j", (pattern) => expect(parsePattern(pattern)).toBeNull());
});

describe("finding mistakes", () => {
  it("groups the places of each, in the order they first appear", () => {
    expect(find("Informations help. It DEPENDS of age. They depend of it; informations.")).toEqual([
      ["information", "Informations", "informations"],
      ["depend", "DEPENDS of", "depend of"],
    ]);
  });

  it("matches whole words only", () => {
    expect(find("They depend offhand on it. Independ of.")).toEqual([]);
  });

  it("matches a number where the pattern asks for one", () => {
    expect(find("It decreased of 5% and decreased of its own accord.")).toEqual([
      ["decrease", "decreased of 5"],
    ]);
  });

  it("never matches over punctuation or a line break", () => {
    expect(find("On what they depend, of course. They depend\nof")).toEqual([]);
  });

  it("leaves alone a phrase that only looks like the wrong preposition", () => {
    const mistakes = [
      ...MISTAKES,
      { id: "associated", patterns: ["associated to"] },
      { id: "familiar", patterns: ["familiar about"] },
    ];
    const correct = [
      "It depends of course on the weather.",
      "It is associated to some extent with age, and associated to a very large extent with diet.",
      "It became familiar about 50 years ago.",
      "They depend of course on us, as people associated to a great degree with it do.",
    ];
    for (const text of correct) expect(find(text, mistakes), text).toEqual([]);
    expect(find("It is associated to a disease.", mistakes)).toHaveLength(1);
  });

  it("can ask for the start of a sentence, and for a comma after it", () => {
    const mistakes = [{ id: "contrary", patterns: ["^ in contrary ,"] }];
    const text =
      "It rose. In contrary, sales fell. They moved in contrary, odd ways. In contrary ways.";
    expect(find(text, mistakes)).toEqual([["contrary", "In contrary"]]);
  });

  it("can allow a comma between two words, and nothing else", () => {
    const mistakes = [{ id: "people", patterns: ["nowadays , people is"] }];
    expect(find("Nowadays, people is busy. But nowadays people is happy.", mistakes)).toEqual([
      ["people", "Nowadays, people is", "nowadays people is"],
    ]);
    const others =
      "Nowadays; people is. Nowadays,\npeople is. Nowadays, people, is. Nowadays. People is.";
    expect(find(others, mistakes)).toEqual([]);
  });

  it("knows a plural possessive from a plural", () => {
    const mistakes = [{ id: "lack", patterns: ["schools lack of"] }];
    expect(find("The schools’ lack of money, and the schools' lack of staff.", mistakes)).toEqual(
      [],
    );
    expect(find("The schools lack of money.", mistakes)).toHaveLength(1);
  });

  it("leaves quoted words alone, but not an inch mark or a quote left open", () => {
    expect(find('The sign said “we depend of you” and "informations".')).toEqual([]);
    expect(find('A 5" pipe. They depend of it.')).toEqual([["depend", "depend of"]]);
  });

  it("takes linear time on a long run of open quotation marks", () => {
    const text = `${"“".repeat(200_000)} They depend of it.`;
    const started = performance.now();
    expect(find(text)).toHaveLength(1);
    // Quadratic took over 30 seconds here.
    expect(performance.now() - started).toBeLessThan(5_000);
  });

  it("takes the longest at one place, whatever the order", () => {
    const expected = [["purpose", "depend of purpose"]];
    expect(find("They depend of purpose.")).toEqual(expected);
    expect(find("They depend of purpose.", [...MISTAKES].reverse())).toEqual(expected);
  });
});
