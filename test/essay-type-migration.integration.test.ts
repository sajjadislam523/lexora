import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixtureContent, toFiles } from "./content-fixture";
import { createTempDatabase } from "./temp-database";
import { promptFiles, writingPromptFixtures } from "./writing-prompt-fixture";

/**
 * Migration 0012 (P18.2) against PostgreSQL, in the order a release runs it: applied to a database
 * that already holds prompts and a learner's attempt, it changes nothing but adds an empty essay
 * type, and the next content import fills that in. Its own throwaway database.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);

type Temp = Awaited<ReturnType<typeof createTempDatabase>>;
type Row = Record<string, unknown>;

describe.skipIf(!hasDatabase)("migration 0012: essay types (PostgreSQL)", () => {
  let temp: Temp;
  const userId = `it-p18-${randomUUID()}`;

  beforeAll(async () => {
    temp = await createTempDatabase({ upTo: "0011_practice_types" });
  });

  afterAll(async () => {
    await temp?.drop();
  });

  const rows = async (table: "writing_prompts" | "writing_attempts") => [
    ...(await temp.db.execute<Row>(sql.raw(`select * from "${table}" order by id`))),
  ];
  const essayTypes = async () =>
    Object.fromEntries((await rows("writing_prompts")).map((row) => [row.id, row.essay_type]));

  it("adds an empty essay type and changes no existing value", async () => {
    const { db } = temp;
    // Raw SQL in the 0011 shape, so later schema changes can't break this setup.
    await db.execute(sql`
      insert into users (id, name, email) values (${userId}, 'Learner', ${`${userId}@example.test`})`);
    await db.execute(sql`
      insert into content_sources (id, name, kind, licence, permitted_uses)
        values ('lexora-editorial', 'Editorial', 'editorial', 'All rights reserved', '{definitions}')`);
    await db.execute(sql`
      insert into writing_prompts (id, task_type, title, prompt, instructions, topic, difficulty,
          minimum_words, suggested_minutes, visual, status, source_id, authored_by)
        values
          ('task-1-commuting-linton', 'task_1', 'Chart', 'Prompt', 'Instructions', 'transport',
            'beginner', 150, 20, '{"kind":"line"}', 'published', 'lexora-editorial', 'claude'),
          ('task-2-remote-work', 'task_2', 'Essay', 'Prompt', 'Instructions', 'work',
            'intermediate', 250, 40, null, 'published', 'lexora-editorial', 'claude')`);
    await db.execute(sql`
      insert into writing_attempts (user_id, prompt_id) values (${userId}, 'task-2-remote-work')`);
    const prompts = await rows("writing_prompts");
    const attempts = await rows("writing_attempts");

    await migrate(db, { migrationsFolder: "drizzle" });

    expect(await rows("writing_prompts")).toEqual(
      prompts.map((row) => ({ ...row, essay_type: null })),
    );
    expect(await rows("writing_attempts")).toEqual(attempts);
  });

  it("gets its essay types from the next import, and keeps the attempt", async () => {
    const attempts = await rows("writing_attempts");
    const { validateContent } = await import("@/server/content/validate");
    const { importContent } = await import("@/server/content/import");
    const content = validateContent([
      ...toFiles(fixtureContent()),
      ...promptFiles(writingPromptFixtures()),
    ]);
    if (!content.ok) throw new Error("the fixtures are invalid");

    await importContent(temp.db, content.content);

    expect(await essayTypes()).toMatchObject({
      "task-1-commuting-linton": null,
      "task-2-remote-work": "benefits_drawbacks",
    });
    expect(await rows("writing_attempts")).toEqual(attempts);
  });
});
