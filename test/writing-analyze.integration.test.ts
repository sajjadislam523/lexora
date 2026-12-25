import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { analyzeWriting } from "@/server/writing/analyze";
import { DatabaseLanguageRepository } from "@/server/repositories/language";
import { SUGGESTION_RELATIONS } from "@/writing/analysis/results";

import { loadPublishedContent } from "./published-content";
import { createTempDatabase } from "./temp-database";

/**
 * A draft's analysis over PostgreSQL (P10.4a), in a throwaway database holding the published
 * content: the real reads give suggestions whose links work. Skipped when no database is configured.
 */
describe.skipIf(!process.env.DATABASE_URL)("analysing a draft (PostgreSQL)", () => {
  let temp: Awaited<ReturnType<typeof createTempDatabase>>;
  let language: DatabaseLanguageRepository;

  beforeAll(async () => {
    temp = await createTempDatabase();
    const { importContent } = await import("@/server/content/import");
    await importContent(temp.db, await loadPublishedContent());
    language = new DatabaseLanguageRepository(temp.db);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("suggests published language with links that open, and nothing where there is none", async () => {
    const text = [
      "However, this is important. However, that is important. However, it is important.",
      "Furthermore, an important dog barked. The dog barked. My dog barked.",
    ].join("\n\n");
    const { linkers, repeated } = await analyzeWriting(text, language);
    const linker = (word: string) => linkers.find((finding) => finding.headword === word)!;
    const repetition = (label: string) => repeated.find((finding) => finding.label === label)!;

    expect(linker("however")).toMatchObject({ overused: true });
    expect(linker("however").suggestions.length).toBeGreaterThan(0);
    expect(repetition("important").suggestions.length).toBeGreaterThan(0);
    expect(repetition("dog barked").suggestions).toEqual([]);

    const all = [...linkers, ...repeated].flatMap((finding) => finding.suggestions);
    for (const { href, term, senseId } of all) {
      const slug = /^\/language\/([^#]+)/.exec(href)![1]!;
      const [summary] = await language.getSenseSummaries([senseId]);
      expect(summary).toMatchObject({ slug, headword: term });
    }
  });

  it("finds published mistakes, and none in the published model answers", async () => {
    const { mistakes } = await analyzeWriting("We must discuss about this problem.", language);
    expect(mistakes).toMatchObject([
      { id: "discuss.talk-about:about", href: expect.stringMatching(/^\/language\/discuss/) },
    ]);
    const answers = (await loadPublishedContent()).writingModelAnswers;
    expect(answers.length).toBeGreaterThan(0);
    for (const { id, paragraphs } of answers) {
      expect((await analyzeWriting(paragraphs.join("\n\n"), language)).mistakes, id).toEqual([]);
    }
  });

  it("falls back to linkers with the same function", async () => {
    const hits = await language.listLinkers();
    const related = await language.relationsFrom(
      hits.map((hit) => hit.senseId),
      SUGGESTION_RELATIONS,
    );
    // A linker with a function and no published relation, whichever the content has today.
    const alone = hits.find(
      (hit) =>
        hit.functions.length > 0 &&
        hit.senseId !== "firstly.sequence" &&
        hit.positions.includes("start") &&
        !related.some((relation) => relation.fromSenseId === hit.senseId) &&
        hits.some(
          (other) =>
            other.senseId !== hit.senseId &&
            other.functions[0] === hit.functions[0] &&
            other.connects === hit.connects,
        ),
    )!;
    const { linkers } = await analyzeWriting(`${alone.headword}, prices rose.`, language);
    const finding = linkers.find((found) => found.senseId === alone.senseId)!;
    expect(finding.suggestions.length).toBeGreaterThan(0);
    for (const { relation } of finding.suggestions) expect(relation).toBe("same_function");
  });
});
