import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { generateExercises, type PracticeMaterial } from "@/learning/exercises";

import { loadPublishedContent } from "./published-content";
import { createTempDatabase } from "./temp-database";

/**
 * Practice material from PostgreSQL (what review sessions will read) equals the material built
 * from content/ before import (what the inventory and content:check use), sense for sense, and
 * so do the exercises generated from it. Skipped without a database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("practice material (PostgreSQL)", () => {
  let temp: Awaited<ReturnType<typeof createTempDatabase>>;
  let load: (ids: readonly string[]) => Promise<PracticeMaterial[]>;
  let built: PracticeMaterial[];

  beforeAll(async () => {
    temp = await createTempDatabase();
    const { importContent } = await import("@/server/content/import");
    const { buildRows } = await import("@/server/content/build");
    const { practiceMaterialFromContent } = await import("@/server/content/practice");
    const { loadPracticeMaterial } = await import("@/server/repositories/language/practice");
    const content = await loadPublishedContent();
    await importContent(temp.db, content);
    built = practiceMaterialFromContent(buildRows(content));
    load = (ids) => loadPracticeMaterial(temp.db, ids);
  });

  afterAll(async () => {
    await temp?.drop();
  });

  it("reads every published sense exactly as built from content/", async () => {
    const ids = built.map((m) => m.senseId);
    expect(await load(ids)).toEqual(built);
  });

  it("generates the same exercises from either", async () => {
    const fromDatabase = await load(built.map((m) => m.senseId));
    for (const [i, material] of fromDatabase.entries()) {
      expect(generateExercises(material, 3)).toEqual(generateExercises(built[i]!, 3));
    }
  });

  it("returns the senses asked for, in that order, skipping unknown ones", async () => {
    const asked = [
      "significant.statistical",
      "nope.nope",
      "significant.notable",
      "significant.statistical",
    ];
    const loaded = await load(asked);
    expect(loaded.map((m) => m.senseId)).toEqual([
      "significant.statistical",
      "significant.notable",
      "significant.statistical",
    ]);
    // Both senses of "significant" keep their labels and the item's forms, listed once.
    expect(loaded[1]).toEqual(built.find((m) => m.senseId === "significant.notable"));
    expect(new Set(loaded[1]!.forms).size).toBe(loaded[1]!.forms.length);
  });

  it("reads nothing for no senses", async () => {
    expect(await load([])).toEqual([]);
  });

  it("names each sense's term and authored mistakes as its practice material does", async () => {
    const { loadMistakeNotes } = await import("@/server/repositories/language/practice");
    const notes = new Map(
      (
        await loadMistakeNotes(
          temp.db,
          built.map((m) => m.senseId),
        )
      ).map((n) => [n.senseId, n]),
    );
    expect(notes.size).toBe(built.length);
    for (const material of built) {
      const note = notes.get(material.senseId);
      expect({ term: note?.term, mistakes: note?.mistakes }, material.senseId).toEqual({
        term: material.term,
        mistakes: material.mistakes,
      });
    }
    expect(await loadMistakeNotes(temp.db, [])).toEqual([]);
  });

  describe("whether Practice can offer a sense (has_exercise)", () => {
    const offerable = () =>
      built.filter((m) => generateExercises(m).length > 0).map((m) => m.senseId);

    it("is stored at import for every sense, as the material read says", async () => {
      const { senses } = await import("@/server/db/schema");
      const rows = await temp.db
        .select({ id: senses.id, hasExercise: senses.hasExercise })
        .from(senses);
      const fromDatabase = await load(rows.map((row) => row.id));
      const withExercise = new Set(
        fromDatabase.filter((m) => generateExercises(m).length > 0).map((m) => m.senseId),
      );
      expect(rows.length).toBe(built.length);
      for (const row of rows) expect(row.hasExercise, row.id).toBe(withExercise.has(row.id));
    });

    it("is counted from the flag, or from the material before an import has set it", async () => {
      const { countWithExercises } = await import("@/server/repositories/language/practice");
      const { senses } = await import("@/server/db/schema");
      const read = async () =>
        (
          await temp.db
            .select({ senseId: senses.id, hasExercise: senses.hasExercise })
            .from(senses)
            .where(inArray(senses.id, ids))
        ).sort((a, b) => ids.indexOf(a.senseId) - ids.indexOf(b.senseId));
      const ids = built.map((m) => m.senseId);
      const expected = offerable().length;
      expect(expected).toBeGreaterThan(0);
      expect(await countWithExercises(temp.db, await read())).toBe(expected);
      expect(await countWithExercises(temp.db, [])).toBe(0);
      // The flag is what's read: a sense flagged false isn't counted.
      await temp.db.update(senses).set({ hasExercise: false }).where(eq(senses.id, ids[0]!));
      expect(await countWithExercises(temp.db, await read())).toBe(expected - 1);
      // Imported before the flag existed: the material decides, with the same result.
      await temp.db.update(senses).set({ hasExercise: null });
      expect(await countWithExercises(temp.db, await read())).toBe(expected);
      await temp.db
        .update(senses)
        .set({ hasExercise: true })
        .where(inArray(senses.id, offerable()));
    });
  });
});
