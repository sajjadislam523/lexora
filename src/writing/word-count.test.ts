import { describe, expect, it } from "vitest";

import { countWords } from "./word-count";

/** Invisible characters are written as escapes. */
const CASES: [text: string, words: number][] = [
  // Nothing to count
  ["", 0],
  [" \t\r\n  \n", 0],
  ["… - – • * & + %", 0],
  ["🙂", 0],
  // Spaces and line breaks
  ["  two   words\n\n", 2],
  ["One.\n\nTwo three.", 3],
  ["ten\u00a0years", 2],
  // Hyphens and apostrophes join
  ["a well-known, up-to-date plan", 4],
  ["don't", 1],
  ["don’t", 1],
  ["the students’ work", 3],
  ["rock ’n’ roll", 3],
  // Numbers, money, dates and times
  ["1,250,000 people", 2],
  ["3.5 per cent", 3],
  ["10 000 people", 3],
  ["45% of", 2],
  ["45 % of", 2],
  ["£2,500", 1],
  ["$5 million", 2],
  ["12/05/2020", 1],
  ["12 May 2020", 3],
  ["10:30 a.m.", 2],
  // Signs between words
  ["and/or", 1],
  ["and / or", 2],
  ["R&D", 1],
  ["research & development", 2],
  ["1990–2000", 1],
  ["1990 – 2000", 2],
  // Em dashes, double hyphens and ellipses separate, with or without spaces. Other dashes need them
  ["cities – and towns", 3],
  ["cities - and towns", 3],
  ["cities–and towns", 2],
  ["cities—and towns", 3],
  ["cities--and towns", 3],
  ["wait… then", 2],
  ["wait…then", 2],
  ["wait...then", 2],
  ["wait … then", 2],
  // Lists and punctuation
  ["• First point", 2],
  ["- First point", 2],
  ["1. First point", 3],
  ["(“However,”)", 1],
  ["end.Next", 1],
  ["good 🙂 idea", 2],
  // Accents, other scripts and invisible characters
  ["naïve café", 2],
  ["cafe\u0301", 1],
  ["আমার বাংলা ভাষা", 3],
  ["我喜欢英语", 1],
  ["in\u200bter\u00adnal", 1],
  ["\u200b", 0],
  ["\ufeffHello there", 2],
];

describe("counting words", () => {
  it.each(CASES)("counts %j as %i", (text, words) => {
    expect(countWords(text)).toBe(words);
  });

  it("counts two texts together as it counts them apart", () => {
    for (const [a, inA] of CASES) {
      for (const [b, inB] of CASES) {
        for (const between of [" ", "\n\n", " – "]) {
          expect(countWords(a + between + b), JSON.stringify([a, between, b])).toBe(inA + inB);
        }
      }
    }
  });
});
