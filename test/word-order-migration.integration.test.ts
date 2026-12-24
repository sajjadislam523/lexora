import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixtureContent, toFiles } from "./content-fixture";
import { createTempDatabase } from "./temp-database";

/**
 * Migration 0013 (P19.1) against PostgreSQL, in the order a release runs it: applied to a database
 * that already holds content, it only adds an empty column and an enum value; the next content
 * import fills the column in. Its own throwaway database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
type Row = Record<string, unknown>;

describe.skipIf(!hasDatabase)("migration 0013: word order (PostgreSQL)", () => {
  let temp: Temp;

  beforeAll(async () => {
    temp = await createTempDatabase({ upTo: "0012_writing_prompt_essay_type" });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  const examples = async () => [
    ...(await temp.db.execute<Row>(sql`select * from examples order by id`)),
  ];

  it("adds an empty column and the exercise type, and changes no existing row", async () => {
    const { db } = temp;
    // Raw SQL in the 0012 shape, so later schema changes can't break this setup.
    await db.execute(sql`
      insert into content_sources (id, name, kind, licence, permitted_uses)
        values ('lexora-editorial', 'Editorial', 'editorial', 'All rights reserved', '{definitions}')`);
    await db.execute(sql`
      insert into language_items (id, slug, kind, headword, normalized, status, source_id, authored_by)
        values ('crucial', 'crucial', 'word', 'crucial', 'crucial', 'published', 'lexora-editorial', 'claude')`);
    await db.execute(sql`
      insert into senses (id, item_id, position, definition, part_of_speech, cefr, registers, skills,
          ielts_relevance, ielts_tasks, best_when)
        values ('crucial.essential', 'crucial', 1, 'not new', 'adjective', 'B2', '{neutral}', '{writing}',
          'core', '{writing-2}', 'something is not new')`);
    await db.execute(sql`
      insert into examples (id, sense_id, position, text, highlights, skill, source_id)
        values ('crucial.essential:ex1', 'crucial.essential', 0, 'It is an old house.', '[]', 'writing',
          'lexora-editorial')`);
    const before = await examples();

    await migrate(db, { migrationsFolder: "drizzle" });

    expect(await examples()).toEqual(before.map((row) => ({ ...row, practice_order: null })));
    const [last] = await db.execute<{ value: string }>(sql`
      select e.enumlabel as value from pg_enum e join pg_type t on t.oid = e.enumtypid
        where t.typname = 'review_exercise_type' order by e.enumsortorder desc limit 1`);
    expect(last!.value).toBe("word_order");
  });

  it("gets its words from the next import", async () => {
    const content = fixtureContent();
    const words = "crucial role in growth";
    const [crucial] = content.items.crucial!.senses as { examples: Record<string, unknown>[] }[];
    crucial!.examples[1]!.practice = { order: words };
    const { validateContent } = await import("@/server/content/validate");
    const { importContent } = await import("@/server/content/import");
    const valid = validateContent(toFiles(content));
    if (!valid.ok) throw new Error("the fixtures are invalid");

    await importContent(temp.db, valid.content);

    const orders = Object.fromEntries((await examples()).map((e) => [e.id, e.practice_order]));
    expect(orders).toMatchObject({
      "crucial.essential:ex1": null,
      "crucial.essential:ex2": words,
    });
  });
});
