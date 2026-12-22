import { describe, expect, it } from "vitest";

import { excerptAt } from "./excerpt";

const at = (text: string, word: string) => {
  const start = text.indexOf(word);
  return excerptAt(text, { start, end: start + word.length });
};

describe("an excerpt", () => {
  it("is the whole line when it is short", () => {
    expect(at("One.\n\nSleep helps.\r\nThree.", "helps")).toEqual({
      text: "Sleep helps.",
      start: 6,
      end: 11,
    });
  });

  it("is cut at spaces on both sides, and still marks the word", () => {
    const text = `${"before 🎉 ".repeat(20)}TARGET${" after 🎉".repeat(20)}`;
    const excerpt = at(text, "TARGET");
    expect(excerpt.text).toMatch(/^… (before|🎉) .*TARGET.*(after|🎉) …$/u);
    expect(excerpt.text.length).toBeLessThan(100);
    expect(excerpt.text.slice(excerpt.start, excerpt.end)).toBe("TARGET");
    expect(excerpt.text.isWellFormed()).toBe(true);
  });

  it("shows the word alone when nothing around it can be cut", () => {
    const excerpt = at(`${"x".repeat(60)}TARGET${"y".repeat(60)}`, "TARGET");
    expect(excerpt.text).toBe("… TARGET …");
    expect(excerpt.text.slice(excerpt.start, excerpt.end)).toBe("TARGET");
  });

  it("works at the very start and end", () => {
    expect(at("Go", "Go")).toEqual({ text: "Go", start: 0, end: 2 });
  });
});
