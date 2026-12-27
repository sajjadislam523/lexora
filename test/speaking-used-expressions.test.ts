import { beforeAll, describe, expect, it } from "vitest";

import { buildRows } from "@/server/content/build";
import { usedExpressions } from "@/server/speaking/used-expressions";

import { MemoryLanguageRepository } from "./memory-language-repository";
import { loadPublishedContent } from "./published-content";

/** A question's useful expressions in a transcript (Phase 26), over the published content. */
let language: MemoryLanguageRepository;
beforeAll(async () => {
  language = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
});

const terms = async (transcript: string, part: "part_2" | "part_3" = "part_3") =>
  (await usedExpressions(transcript, { part, topic: "transport" }, language)).used.map(
    ({ term }) => term,
  );

describe("the useful expressions in a transcript", () => {
  it("are listed in the order they were said, with how often and where first", async () => {
    const { used, offered } = await usedExpressions(
      "Public transport is cheap. I agree that public transport helps, for example buses.",
      { part: "part_3", topic: "transport" },
      language,
    );
    expect(used.map(({ term, times }) => [term, times])).toEqual([
      ["public transport", 2],
      ["agree", 1],
      ["for example", 1],
    ]);
    const { text, start, end } = used[0]!.excerpt;
    expect(text.slice(start, end)).toBe("Public transport");
    expect(used[0]!.href).toBe("/language/public-transport");
    expect(offered).toBeGreaterThan(used.length);
  });

  it("are found in other forms and spellings, but not as related words", async () => {
    expect(await terms("my friend agreed and we commuted")).toEqual(["agree", "commute"]);
    expect(await terms("public transportation")).toEqual(["public transport"]);
    // Listed under "likely" and "commute" for search only.
    expect(await terms("it is unlikely that a commuter helps")).toEqual([]);
    expect(await terms("commuters are tired")).toEqual([]);
  });

  it("aren't found inside a longer linking word", async () => {
    expect(await terms("we stayed because of the rain", "part_2")).toEqual([]);
    expect(await terms("we stayed because it rained", "part_2")).toEqual(["because"]);
    expect(await terms("we stayed because of the rain")).toEqual(["because of"]);
    expect(await terms("I like it because of course it is quick")).toEqual(["because"]);
  });

  it("are found without punctuation, but not across it", async () => {
    expect(await terms("it is cheap what's more it is quick", "part_2")).toContain("what's more");
    expect(await terms("The seats are public, transport is not.")).toEqual([]);
  });

  it("need a transcript", async () => {
    for (const nothing of ["", "  \n", "…"]) {
      expect(await usedExpressions(nothing, { part: "part_1", topic: "work" }, language)).toEqual({
        offered: 0,
        used: [],
      });
    }
  });
});
