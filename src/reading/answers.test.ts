import { describe, expect, it } from "vitest";

import { countAnswered, packAnswers, unpackAnswers } from "./answers";

describe("answers as one text", () => {
  const ids = ["one", "two", "three"];

  it("is the same text whatever order the answers were given in", () => {
    const text = packAnswers(ids, { three: "c", one: "a" });
    expect(text).toBe(packAnswers(ids, { one: "a", three: "c" }));
    expect(unpackAnswers(text)).toEqual({ one: "a", three: "c" });
  });

  it("keeps an answer as typed, and leaves out blank ones and other questions'", () => {
    const text = packAnswers(ids, { one: "grey ", two: "  ", other: "x" });
    expect(unpackAnswers(text)).toEqual({ one: "grey " });
  });

  it("cuts an answer at the length the server accepts", () => {
    expect(unpackAnswers(packAnswers(ids, { one: "a".repeat(200) })).one).toHaveLength(100);
  });

  it("counts what is answered", () => {
    expect(countAnswered({ one: "a", two: " " })).toBe(1);
  });
});
