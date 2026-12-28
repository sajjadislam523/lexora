import { beforeAll, describe, expect, it, vi } from "vitest";

import { buildRows } from "@/server/content/build";
import { analyzeWriting, type AnalysisLanguage } from "@/server/writing/analyze";
import { SUGGESTION_RELATIONS, SUGGESTIONS_PER_FINDING } from "@/writing/analysis/results";

import { MemoryLanguageRepository } from "./memory-language-repository";
import { loadPublishedContent } from "./published-content";

/**
 * A draft's findings with Lexora's suggestions (P10.4a), over the published content in memory.
 * test/writing-analyze.integration.test.ts runs the same over PostgreSQL.
 */
const DRAFT = [
  "Overall, the government should help. However, it is an important problem.",
  "However, some people think it is a big problem. However, the problem is important.",
  "This is important because the problem grows, and it is important to act. A dog barked.",
  "Another dog barked. A third dog barked. The dogs barked.",
].join("\n\n");

let language: MemoryLanguageRepository;
beforeAll(async () => {
  language = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
});

describe("a draft's analysis", () => {
  it("offers published alternatives with links, at most three for each finding", async () => {
    const { linkers, repeated } = await analyzeWriting(DRAFT, language);
    const important = repeated.find((finding) => finding.label === "important")!;
    expect(important.occurrences).toHaveLength(4);
    expect(important.suggestions).toHaveLength(SUGGESTIONS_PER_FINDING);
    const all = [...linkers, ...repeated].flatMap((finding) => finding.suggestions);
    const known = await language.getSenseSummaries(all.map((suggestion) => suggestion.senseId));
    for (const suggestion of all) {
      const summary = known.find(({ senseId }) => senseId === suggestion.senseId)!;
      expect(suggestion.term).toBe(summary.headword);
      expect(suggestion.href.split("#")[0]).toBe(`/language/${summary.slug}`);
      expect([...SUGGESTION_RELATIONS, "same_function"]).toContain(suggestion.relation);
    }
  });

  it("never offers a word instead of itself, or one linker twice", async () => {
    const { linkers, repeated } = await analyzeWriting(DRAFT, language);
    for (const { headword, suggestions } of linkers) {
      const terms = suggestions.map((suggestion) => suggestion.term);
      expect(terms).not.toContain(headword);
      expect(new Set(terms).size).toBe(terms.length);
    }
    for (const { forms, suggestions } of repeated) {
      for (const { term } of suggestions) expect(forms).not.toContain(term);
    }
  });

  it("offers nothing when Lexora has nothing", async () => {
    const { repeated } = await analyzeWriting(DRAFT, language);
    const phrase = repeated.find((finding) => finding.label === "dog barked")!;
    expect(phrase.suggestions).toEqual([]);
  });

  it("never offers a linker that is overused itself", async () => {
    const text = `${"However, it rose. ".repeat(3)}${"Nevertheless, it fell. ".repeat(3)}`;
    const { linkers } = await analyzeWriting(text, language);
    expect(linkers.map((finding) => finding.overused)).toEqual([true, true]);
    for (const { suggestions } of linkers) {
      for (const { term } of suggestions) expect(["however", "nevertheless"]).not.toContain(term);
    }
  });

  it("falls back to linkers with the same function that join the same things", async () => {
    const without: AnalysisLanguage = Object.assign(Object.create(language), {
      relationsFrom: async () => [],
    });
    const { linkers } = await analyzeWriting("Furthermore, it rose. Overall, it fell.", without);
    const [furthermore, overall] = linkers;
    expect(furthermore!.suggestions).toHaveLength(SUGGESTIONS_PER_FINDING);
    const hits = await language.listLinkers();
    const source = hits.find((hit) => hit.senseId === furthermore!.senseId)!;
    for (const { senseId, relation } of furthermore!.suggestions) {
      expect(relation).toBe("same_function");
      const hit = hits.find((other) => other.senseId === senseId)!;
      expect(hit.functions[0]).toBe("addition");
      expect(hit.connects).toBe(source.connects);
    }
    // "Overall" has no function, so nothing does the same job.
    expect(overall!.suggestions).toEqual([]);
  });

  it("finds a published mistake, with its correction, reason and page", async () => {
    const text = "Many children depend of one parent. Some depend on two.";
    const { mistakes } = await analyzeWriting(text, language);
    expect(mistakes).toMatchObject([
      {
        id: "depend-on.rely:of",
        right: "Many families depend on one income.",
        headword: "depend on",
        occurrences: [{ start: 14, end: 23, text: "depend of" }],
      },
    ]);
    expect(mistakes[0]!.href).toMatch(/^\/language\/depend-on/);
    expect(mistakes[0]!.explanation).toContain("never");
    expect(mistakes[0]).not.toHaveProperty("patterns");
  });

  it("shows how a word is used when its preposition is wrong, and only then (Phase 27)", async () => {
    const usage = async (text: string) => {
      const { mistakes } = await analyzeWriting(text, language);
      expect(mistakes, text).toHaveLength(1);
      return mistakes[0]!.usage;
    };
    // Linked to the mistake by its author.
    expect(await usage("Children depend of their parents.")).toMatch(/^depend on \+ noun/);
    // The word has two patterns, "to" and "by": the one the correction uses.
    expect(await usage("Profits decreased of 5%.")).toBe("decrease by + amount");
    expect(await usage("It depends in the weather.")).toMatch(/^depend on \+ noun \/ wh-clause/);
    // The correction has no preposition, though the word has a pattern: "benefit from".
    expect(await usage("The policy will benefit to farmers.")).toBeUndefined();
    expect(await usage("We must discuss about this problem.")).toBeUndefined();
    // Not a preposition mistake.
    expect(await usage("Problems arised from the new rules.")).toBeUndefined();
  });

  it("makes the same few reads for a long draft as for a short one", async () => {
    const reads = async (text: string) => {
      const count = vi.fn();
      const counted = new Proxy(language, {
        get(target, name) {
          const value = Reflect.get(target, name) as unknown;
          if (typeof value !== "function") return value;
          return (...args: unknown[]) => {
            count(name);
            return Reflect.apply(value, target, args) as unknown;
          };
        },
      });
      await analyzeWriting(text, counted);
      return count.mock.calls.length;
    };
    // Nine reads at most: the ninth is the prepositions of the mistakes found (Phase 27).
    const short = await reads("However, it rose.");
    expect(short).toBeLessThanOrEqual(9);
    expect(await reads(DRAFT.repeat(20))).toBe(short);
  });

  it("never counts or answers a word as its opposite", async () => {
    const likely = await analyzeWriting("It is likely. It is unlikely. ".repeat(2), language);
    expect(likely.repeated).toEqual([]);
    const { repeated } = await analyzeWriting("It is inappropriate. ".repeat(4), language);
    expect(repeated).toMatchObject([{ label: "inappropriate", suggestions: [] }]);
  });

  it("never suggests language published only for speaking", async () => {
    const hits = await language.listLinkers();
    const text = hits.map((hit) => `${hit.headword}, it rose.`).join(" ");
    const { linkers } = await analyzeWriting(text, language);
    const ids = linkers.flatMap((finding) => finding.suggestions.map(({ senseId }) => senseId));
    expect(ids.length).toBeGreaterThan(10);
    for (const { skills } of await language.getSenseSummaries(ids)) {
      expect(skills).toContain("writing");
    }
  });

  it("never swaps an ordering word with one that adds a point", async () => {
    const { linkers } = await analyzeWriting("Firstly, it rose. Also, it fell.", language);
    expect(linkers.map((finding) => finding.headword)).toEqual(["firstly", "also"]);
    expect(linkers[0]!.suggestions).toEqual([]);
    expect(linkers[1]!.suggestions.map(({ term }) => term)).not.toContain("firstly");
  });

  it("finds nothing in an empty draft", async () => {
    expect(await analyzeWriting("", language)).toEqual({ mistakes: [], linkers: [], repeated: [] });
  });

  it("gives the same answer every time", async () => {
    expect(await analyzeWriting(DRAFT, language)).toEqual(await analyzeWriting(DRAFT, language));
  });
});
