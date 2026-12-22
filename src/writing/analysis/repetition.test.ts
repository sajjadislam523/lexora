import { describe, expect, it } from "vitest";

import {
  findRepetition,
  REPEATED_PHRASE_FROM,
  REPEATED_WORD_FROM,
  stem,
  STOP_WORDS,
} from "./repetition";
import { tokenise } from "./tokens";

const BASE_FORMS = new Map([
  ["rise", "rise"],
  ["rose", "rise"],
  ["risen", "rise"],
]);
const find = (text: string, ignored?: { start: number; end: number }[]) =>
  findRepetition(text, tokenise(text), BASE_FORMS, ignored);
const counts = (text: string) =>
  find(text).map(({ kind, label, occurrences }) => [kind, label, occurrences.length]);

describe("repeated words", () => {
  it("are reported from four uses, not before", () => {
    expect(REPEATED_WORD_FROM).toBe(4);
    expect(counts("Traffic. Traffic. Traffic.")).toEqual([]);
    expect(counts("Traffic. Traffic. Traffic. Traffic.")).toEqual([["word", "traffic", 4]]);
  });

  it("never include function words, numbers or signs", () => {
    const text = "It is the one that they have and we don’t, in 1990, £5. ".repeat(6);
    expect(counts(text)).toEqual([]);
  });

  it("list every place with its exact text, also after an emoji", () => {
    const text = "🎉 City life. Cities grow; the City’s parks, “cities”.";
    const [finding, ...others] = find(text);
    expect(others).toEqual([]);
    expect(finding!.occurrences.map((occurrence) => occurrence.text)).toEqual([
      "City",
      "Cities",
      "City’s",
      "cities",
    ]);
    for (const { start, end, text: used } of finding!.occurrences) {
      expect(text.slice(start, end)).toBe(used);
    }
    expect(finding).toMatchObject({ label: "cities", forms: ["city", "cities", "city's"] });
  });

  it("never count two words as one because they look alike", () => {
    expect(counts("A car is quick. Cars pollute. Health care costs. People care.")).toEqual([]);
    expect(counts("City life. Our lives. Village life. Long lives.")).toEqual([
      ["word", "life", 4],
    ]);
  });

  it("group by the authored forms first, which no ending rule would find", () => {
    expect(find("Prices rose. Rents rise. Costs rising. Fares risen.")[0]).toMatchObject({
      label: "rose",
      forms: ["rose", "rise", "rising", "risen"],
    });
  });

  it("are named by the form used most, or the first on a tie", () => {
    expect(find("Job. Jobs. Jobs. Job. Jobs.")[0]!.label).toBe("jobs");
    expect(find("Job. Jobs. Jobs. Job.")[0]!.label).toBe("job");
  });

  it("come most used first, then in the order they appear", () => {
    const text = `${"Bus. ".repeat(4)}${"Car. ".repeat(5)}${"Tram. ".repeat(4)}`;
    expect(counts(text)).toEqual([
      ["word", "car", 5],
      ["word", "bus", 4],
      ["word", "tram", 4],
    ]);
  });
});

describe("repeated phrases", () => {
  it("are reported from three uses, and their words not again", () => {
    expect(REPEATED_PHRASE_FROM).toBe(3);
    expect(counts("Climate change hurts. Climate change kills.")).toEqual([]);
    expect(counts("Climate change. Climate change. Climate change. Climate change.")).toEqual([
      ["phrase", "climate change", 4],
    ]);
  });

  it("don't hide a word that is also used on its own", () => {
    expect(counts("Climate change. Climate change. Climate change. The climate.")).toEqual([
      ["word", "climate", 4],
      ["phrase", "climate change", 3],
    ]);
  });

  it("take the longest, and count inflections together", () => {
    expect(counts("The number of people. A number of people. Numbers of people.")).toEqual([
      ["phrase", "number of people", 3],
    ]);
  });

  it("start and end with content words, and never run over punctuation", () => {
    expect(counts("Of the parks. Of the lakes. Of the roads.")).toEqual([]);
    expect(counts("Air, quality. Air; quality. Air. Quality.")).toEqual([]);
  });

  it("never share a word with the same phrase before it", () => {
    expect(counts("big big big big big")).toEqual([["word", "big", 5]]);
  });
});

describe("what is left out", () => {
  it("the linkers already reported, and phrases running over them", () => {
    const text = "Particularly good. Particularly good. Particularly good. Particularly good.";
    expect(counts(text)).toEqual([["phrase", "particularly good", 4]]);
    const linkers = tokenise(text).filter((token) => token.normalised === "particularly");
    expect(find(text, linkers).map(({ kind, label }) => [kind, label])).toEqual([["word", "good"]]);
  });

  it("nothing in an empty draft", () => expect(find("")).toEqual([]));

  it("holds stop words as the text is normalised", () => {
    for (const word of STOP_WORDS) expect(tokenise(word)[0]?.normalised, word).toBe(word);
  });
});

describe("the ending rule", () => {
  it.each([
    ["city", "cities"],
    ["box", "boxes"],
    ["work", "works", "worked", "working"],
    ["house", "houses", "housing"],
    ["stop", "stops", "stopped", "stopping"],
    ["reply", "replies", "replied", "replying"],
    ["sell", "sells", "selling"],
    ["pass", "passes", "passed"],
    ["child", "children"],
    ["life", "lives"],
    ["care", "cares", "cared", "caring"],
    ["plan", "plans", "planned", "planning"],
    ["use", "uses", "used", "using"],
    ["size", "sizes"],
    ["bus", "buses"],
    ["type", "types", "typing"],
    ["show", "shows", "showed", "showing"],
    ["add", "adds", "added", "adding"],
    ["increase", "increases", "increased", "increasing"],
    ["constructor", "constructors"],
  ])("groups %s with its forms", (...forms) => {
    expect(new Set(forms.map(stem)).size).toBe(1);
  });

  it.each([
    ["new", "news"],
    ["th", "thing"],
    ["need", "nee"],
    ["analysis", "analys"],
    ["campus", "campu"],
    ["bus", "business"],
    ["car", "care"],
    ["cars", "caring"],
    ["plan", "plane"],
    ["planned", "planes"],
    ["rat", "rate"],
    ["sit", "site"],
    ["human", "humane"],
    ["cloth", "clothes"],
  ])("keeps %s and %s apart", (one, other) => expect(stem(one)).not.toBe(stem(other)));
});
