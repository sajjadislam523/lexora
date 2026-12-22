import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import { countWords } from "../word-count";

import { tokenise } from "./tokens";

const MODEL_ANSWERS = path.join(process.cwd(), "content/writing/model-answers");

/** Every authored model answer, as the importer stores it: paragraphs joined by blank lines. */
const answers = readdirSync(MODEL_ANSWERS)
  .filter((file) => file.endsWith(".yaml"))
  .map((file) => {
    const { paragraphs } = parse(readFileSync(path.join(MODEL_ANSWERS, file), "utf8")) as {
      paragraphs: string[];
    };
    return [file, paragraphs.join("\n\n")] as const;
  });

const words = (text: string) => tokenise(text).map((token) => token.text);
const starting = (text: string, key: "startsParagraph" | "startsSentence" | "startsClause") =>
  tokenise(text)
    .filter((token) => token[key])
    .map((token) => token.text);

describe("the words found", () => {
  it.each([
    ["", []],
    ["  \n ", []],
    ["cities – and towns", ["cities", "and", "towns"]],
    ["“Well-being”, he said.", ["Well-being", "he", "said"]],
    ["It’s £2,500 (or 3.5%).", ["It’s", "2,500", "or", "3.5"]],
    ["one—two…three--four", ["one", "two", "three", "four"]],
    ["🎉 yes 👍🏽", ["yes"]],
    ["নগর জীবন।", ["নগর", "জীবন"]],
    ["cafe\u0301, naïve", ["cafe\u0301", "naïve"]],
  ])("in %j are %j", (text, expected) => {
    expect(words(text)).toEqual(expected);
  });

  it.each([
    "",
    "one",
    "one  two\n\nthree",
    "- a bullet\n- another",
    "state-of-the-art and/or 12/05/2020",
    "well … then... go -- now",
    "however,the end",
    "A 🎉 B",
    "' \" . ,",
    "x\u00a0y\tz",
  ])("are as many as the word count of %j", (text) => {
    expect(tokenise(text)).toHaveLength(countWords(text));
  });

  it("has model answers to check against", () => expect(answers.length).toBeGreaterThan(5));

  it.each(answers)("in %s match the word count, and their offsets give their text", (_, text) => {
    const tokens = tokenise(text);
    expect(tokens).toHaveLength(countWords(text));
    for (const token of tokens) expect(text.slice(token.start, token.end)).toBe(token.text);
  });

  it("have offsets in UTF-16 units, as a text field's selection does", () => {
    const text = "🎉🎉 “Overall”, it rose.";
    const [first] = tokenise(text);
    expect(first).toMatchObject({ text: "Overall", start: 6, end: 13, normalised: "overall" });
    expect(text.slice(first!.start, first!.end)).toBe("Overall");
  });

  it.each(["'", "!", "-", "’"])("take linear time to find around a long run of %s", (mark) => {
    const run = mark.repeat(19_998);
    const started = performance.now();
    for (const text of [`a${run}a`, `a${run}`, `${run}a`]) tokenise(text);
    // A few milliseconds; the limit only has to tell it from quadratic time on a busy machine.
    expect(performance.now() - started).toBeLessThan(150);
  });

  it("are normalised as stored language is", () => {
    expect(tokenise("What’s Well-Being").map((token) => token.normalised)).toEqual([
      "what's",
      "well-being",
    ]);
  });
});

describe("where parts start", () => {
  it("a paragraph starts at the beginning and after any line break", () => {
    expect(starting("One two.\nThree four.\n\n  Five", "startsParagraph")).toEqual([
      "One",
      "Three",
      "Five",
    ]);
  });

  it("a sentence starts after a full stop, a question or an exclamation, also in quotes", () => {
    expect(
      starting("It rose. Then it fell! Why? “Prices.” Nobody knows… Really", "startsSentence"),
    ).toEqual(["It", "Then", "Why", "Prices", "Nobody", "Really"]);
  });

  it("a sentence doesn't start after an abbreviation, a decimal or a comma", () => {
    expect(
      starting(
        "Fuels, e.g. coal, i.e. Welsh coal, cost Mr. Smith 3.5 times more",
        "startsSentence",
      ),
    ).toEqual(["Fuels"]);
    expect(starting("Buses, trains, etc. were full.", "startsSentence")).toEqual(["Buses"]);
    expect(starting("Buses, trains, etc. They were full.", "startsSentence")).toEqual([
      "Buses",
      "They",
    ]);
  });

  it("a sentence starts after the answer “no.”, but not inside “No. 5”", () => {
    expect(starting("The answer is no. Overall, it fell.", "startsSentence")).toEqual([
      "The",
      "Overall",
    ]);
    expect(starting("See chart No. 5 here.", "startsSentence")).toEqual(["See"]);
  });

  it("a clause also starts after a comma, colon, semicolon, bracket or dash", () => {
    expect(
      starting("It rose, however; it fell (twice) – overall: no - change.", "startsClause"),
    ).toEqual(["It", "however", "it", "twice", "overall", "no", "change"]);
    expect(starting("a well-known fact", "startsClause")).toEqual(["a"]);
  });

  it("a paragraph's start is a sentence's, and a sentence's is a clause's", () => {
    for (const token of answers.flatMap(([, text]) => tokenise(text))) {
      if (token.startsParagraph) expect(token.startsSentence).toBe(true);
      if (token.startsSentence) expect(token.startsClause).toBe(true);
    }
  });
});
