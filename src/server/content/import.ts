import "server-only";

import {
  and,
  desc,
  eq,
  getTableColumns,
  getTableName,
  inArray,
  notInArray,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

import type { Database } from "@/server/db/connect";
import * as schema from "@/server/db/schema";

import { SPEAKING_PART_DEFAULTS } from "@/speaking/schema/vocabulary";

import { buildRows, contentChecksum, type ContentRows } from "./build";
import type { ValidatedContent } from "./validate";

/**
 * Imports validated content into PostgreSQL in one transaction (content/README.md → Importing):
 *
 * 1. Lock, so two imports can't interleave, and stop if the content is unchanged since the last
 *    release (same checksum): running an import twice changes nothing.
 * 2. Refuse unsafe changes: a published or retired item, sense, Writing prompt, model answer or
 *    Speaking question missing from the content, published content returned to draft, a slug
 *    change without the old slug kept, or a draft prompt or question that learners have attempts
 *    on missing from the content.
 * 3. Upsert sources, items, forms, senses, keyed child rows, then Writing prompts and their model
 *    answers, then Speaking questions (Part 2 cards before the Part 3 questions that follow them)
 *    and their model answers, then Reading passages and tests, by their authored IDs. Rows whose values didn't change aren't touched.
 * 4. Delete child rows (examples, collocations, patterns, frames, mistakes, relations, triggers,
 *    entries) that are no longer authored. Items, senses, prompts, model answers and questions are
 *    never deleted, except drafts that were never published (model answers before their prompts;
 *    draft questions after the question upsert, Part 3 first).
 * 5. Write inverse relations, rebuild the search vectors, and record a release.
 * 6. After the commit, refresh the planner's statistics for the content tables (ANALYZE). Until
 *    autovacuum gets to them, a large import leaves PostgreSQL planning search queries for the
 *    previous row counts, which made typo correction about ten times slower at 270 items.
 */

export type ImportResult = {
  status: "imported" | "unchanged";
  checksum: string;
  releaseId?: number;
  counts: Record<string, number>;
};

export class UnsafeImportError extends Error {
  constructor(readonly problems: string[]) {
    super(`Refusing to import:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
    this.name = "UnsafeImportError";
  }
}

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function importContent(
  db: Database,
  content: ValidatedContent,
  options: { gitSha?: string; force?: boolean } = {},
): Promise<ImportResult> {
  const checksum = contentChecksum(content);
  const rows = buildRows(content);
  const counts = countRows(content, rows);

  const result = await db.transaction(async (tx): Promise<ImportResult> => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('lexora:content-import'))`);

    const [latest] = await tx
      .select({ checksum: schema.contentReleases.checksum })
      .from(schema.contentReleases)
      .orderBy(desc(schema.contentReleases.id))
      .limit(1);
    if (!options.force && latest?.checksum === checksum) {
      return { status: "unchanged", checksum, counts };
    }

    const removedDrafts = await checkSafety(tx, rows);
    await removeDrafts(tx, removedDrafts);
    await write(tx, rows, removedDrafts);

    const [release] = await tx
      .insert(schema.contentReleases)
      .values({ checksum, gitSha: options.gitSha ?? null, counts })
      .returning({ id: schema.contentReleases.id });
    await tx
      .update(schema.languageItems)
      .set({ releaseId: release!.id })
      .where(sql`${schema.languageItems.releaseId} is null`);

    return { status: "imported", checksum, releaseId: release!.id, counts };
  });
  if (result.status === "imported") await refreshStatistics(db);
  return result;
}

/** The tables search reads, analysed so their plans match the imported row counts (step 6). */
const SEARCHED_TABLES: PgTable[] = [
  schema.languageItems,
  schema.itemForms,
  schema.senses,
  schema.linkerDetails,
  schema.mistakes,
  schema.collocations,
  schema.prepositionPatterns,
  schema.examples,
  schema.frames,
  schema.senseRelations,
  schema.intents,
  schema.intentTriggers,
  schema.intentEntries,
];

async function refreshStatistics(db: Database) {
  const tables = SEARCHED_TABLES.map((table) => sql.identifier(getTableName(table)));
  await db.execute(sql`analyze ${sql.join(tables, sql`, `)}`);
}

// ── Safety checks ──────────────────────────────────────────────────────────────────────────

/** Returns the drafts that may be removed; throws on anything unsafe. */
async function checkSafety(tx: Transaction, rows: ContentRows) {
  const problems: string[] = [];
  const items = new Map(rows.items.map((item) => [item.id, item]));
  const senses = new Set(rows.senses.map((sense) => sense.id));
  const previousSlugs = new Map<string, Set<string>>();
  for (const { itemId, slug } of rows.slugHistory) {
    previousSlugs.set(itemId, (previousSlugs.get(itemId) ?? new Set()).add(slug));
  }

  const existingItems = await tx
    .select({
      id: schema.languageItems.id,
      slug: schema.languageItems.slug,
      status: schema.languageItems.status,
    })
    .from(schema.languageItems);
  const existingStatus = new Map(existingItems.map((item) => [item.id, item.status]));
  const draftItems: string[] = [];

  for (const existing of existingItems) {
    const next = items.get(existing.id);
    if (!next) {
      if (existing.status === "draft") draftItems.push(existing.id);
      else {
        problems.push(
          `item "${existing.id}" is ${existing.status} but missing from content/: set status: retired instead of deleting it`,
        );
      }
      continue;
    }
    if (existing.status !== "draft" && next.status === "draft") {
      problems.push(
        `item "${existing.id}" was ${existing.status} and can't return to draft: retire it instead`,
      );
    }
    if (next.slug !== existing.slug && !previousSlugs.get(existing.id)?.has(existing.slug)) {
      problems.push(
        `item "${existing.id}" changed slug from "${existing.slug}" to "${next.slug}": add "${existing.slug}" to previous_slugs so old links keep working`,
      );
    }
  }

  const existingSenses = await tx
    .select({ id: schema.senses.id, itemId: schema.senses.itemId })
    .from(schema.senses);
  const draftSenses: string[] = [];
  for (const existing of existingSenses) {
    if (senses.has(existing.id)) continue;
    if (existingStatus.get(existing.itemId) === "draft") draftSenses.push(existing.id);
    else {
      problems.push(
        `sense "${existing.id}" is missing from content/: mark it retired: true instead of deleting it`,
      );
    }
  }

  const writing = await checkWritingSafety(tx, rows, problems);
  const speaking = await checkSpeakingSafety(tx, rows, problems);
  const reading = await checkReadingSafety(tx, rows, problems);

  if (problems.length > 0) throw new UnsafeImportError(problems);
  return { items: draftItems, senses: draftSenses, ...writing, ...speaking, ...reading };
}

/**
 * Content rows missing from the content, or returned to draft: published and retired rows are
 * problems; missing drafts are returned, as the rows that may be deleted.
 */
function missingDrafts<E extends { id: string; status: string }>(
  problems: string[],
  noun: string,
  folder: (row: E) => string,
  existing: E[],
  next: { id: string; status?: string | null }[],
) {
  const nextStatus = new Map(next.map((row) => [row.id, row.status]));
  const drafts: string[] = [];
  for (const row of existing) {
    const { id, status } = row;
    const authored = nextStatus.get(id);
    if (authored === undefined) {
      if (status === "draft") drafts.push(id);
      else {
        problems.push(
          `${noun} "${id}" is ${status} but missing from ${folder(row)}: set status: retired instead of deleting it`,
        );
      }
    } else if (status !== "draft" && authored === "draft") {
      problems.push(`${noun} "${id}" was ${status} and can't return to draft: retire it instead`);
    }
  }
  return drafts;
}

/** The refusal for a draft that learners have attempts on (possible only with local preview). */
function attemptedDraft(noun: string, id: string, count: number) {
  return `${noun} "${id}" is a draft with ${count} learner attempt${count === 1 ? "" : "s"}, so it can't be deleted: keep its file with status: retired`;
}

/**
 * The same rules for Writing prompts and model answers, plus one more: a draft prompt that learners
 * have attempts on (possible only with local draft preview) can't be deleted, because attempts
 * reference prompts with restrict. The author keeps its file with status: retired instead.
 */
async function checkWritingSafety(tx: Transaction, rows: ContentRows, problems: string[]) {
  const prompts = await tx
    .select({ id: schema.writingPrompts.id, status: schema.writingPrompts.status })
    .from(schema.writingPrompts);
  const answers = await tx
    .select({ id: schema.writingModelAnswers.id, status: schema.writingModelAnswers.status })
    .from(schema.writingModelAnswers);
  const draftPrompts = missingDrafts(
    problems,
    "writing prompt",
    () => "content/writing/prompts/",
    prompts,
    rows.writingPrompts,
  );
  const draftAnswers = missingDrafts(
    problems,
    "model answer",
    () => "content/writing/model-answers/",
    answers,
    rows.writingModelAnswers,
  );

  const attempted = new Map<string, number>();
  if (draftPrompts.length > 0) {
    const counts = await tx
      .select({ promptId: schema.writingAttempts.promptId, count: sql<number>`count(*)::int` })
      .from(schema.writingAttempts)
      .where(inArray(schema.writingAttempts.promptId, draftPrompts))
      .groupBy(schema.writingAttempts.promptId);
    for (const { promptId, count } of counts) {
      attempted.set(promptId, count);
      problems.push(attemptedDraft("writing prompt", promptId, count));
    }
  }

  return {
    writingPrompts: draftPrompts.filter((id) => !attempted.has(id)),
    writingModelAnswers: draftAnswers,
  };
}

/**
 * The Writing rules for Speaking questions, each named with its part's folder. A draft question
 * that learners have attempts on can't be deleted: attempts reference questions with restrict.
 */
async function checkSpeakingSafety(tx: Transaction, rows: ContentRows, problems: string[]) {
  const existing = await tx
    .select({
      id: schema.speakingQuestions.id,
      status: schema.speakingQuestions.status,
      part: schema.speakingQuestions.part,
    })
    .from(schema.speakingQuestions);
  const drafts = missingDrafts(
    problems,
    "speaking question",
    (row) => `content/${SPEAKING_PART_DEFAULTS[row.part].folder}/`,
    existing,
    rows.speakingQuestions,
  );

  const attempted = new Set<string>();
  if (drafts.length > 0) {
    const counts = await tx
      .select({ questionId: schema.speakingAttempts.questionId, count: sql<number>`count(*)::int` })
      .from(schema.speakingAttempts)
      .where(inArray(schema.speakingAttempts.questionId, drafts))
      .groupBy(schema.speakingAttempts.questionId);
    for (const { questionId, count } of counts) {
      attempted.add(questionId);
      problems.push(attemptedDraft("speaking question", questionId, count));
    }
  }

  const answers = await tx
    .select({ id: schema.speakingModelAnswers.id, status: schema.speakingModelAnswers.status })
    .from(schema.speakingModelAnswers);
  return {
    speakingQuestions: drafts.filter((id) => !attempted.has(id)),
    speakingModelAnswers: missingDrafts(
      problems,
      "speaking model answer",
      () => "content/speaking/model-answers/",
      answers,
      rows.speakingModelAnswers,
    ),
  };
}

/**
 * The same rules for Reading passages and tests: a draft with learner attempts can't be deleted. The
 * passages of a published test never change.
 */
async function checkReadingSafety(tx: Transaction, rows: ContentRows, problems: string[]) {
  const existing = await tx
    .select({ id: schema.readingPassages.id, status: schema.readingPassages.status })
    .from(schema.readingPassages);
  const drafts = missingDrafts(
    problems,
    "reading passage",
    () => "content/reading/",
    existing,
    rows.readingPassages,
  );
  const attempted = new Set<string>();
  if (drafts.length > 0) {
    const counts = await tx
      .select({ passageId: schema.readingAttempts.passageId, count: sql<number>`count(*)::int` })
      .from(schema.readingAttempts)
      .where(inArray(schema.readingAttempts.passageId, drafts))
      .groupBy(schema.readingAttempts.passageId);
    for (const { passageId, count } of counts) {
      attempted.add(passageId);
      problems.push(attemptedDraft("reading passage", passageId, count));
    }
  }

  const tests = await tx
    .select({
      id: schema.readingTests.id,
      status: schema.readingTests.status,
      passageIds: schema.readingTests.passageIds,
    })
    .from(schema.readingTests);
  const draftTests = missingDrafts(
    problems,
    "reading test",
    () => "content/reading/tests/",
    tests,
    rows.readingTests,
  );
  // A sitting reads its order and its question numbers from the test.
  const authored = new Map(rows.readingTests.map((test) => [test.id, test.passageIds]));
  for (const { id, status, passageIds } of tests) {
    const next = authored.get(id);
    if (status !== "draft" && next && next.join() !== passageIds.join()) {
      problems.push(
        `reading test "${id}" is ${status}, so its passages can't change: retire it and add another`,
      );
    }
  }
  const sat = new Set<string>();
  if (draftTests.length > 0) {
    const counts = await tx
      .select({ testId: schema.readingSittings.testId, count: sql<number>`count(*)::int` })
      .from(schema.readingSittings)
      .where(inArray(schema.readingSittings.testId, draftTests))
      .groupBy(schema.readingSittings.testId);
    for (const { testId, count } of counts) {
      sat.add(testId);
      problems.push(attemptedDraft("reading test", testId, count));
    }
  }
  return {
    readingPassages: drafts.filter((id) => !attempted.has(id)),
    readingTests: draftTests.filter((id) => !sat.has(id)),
  };
}

/**
 * Drafts that were never published can go: nothing outside the content can refer to them. Speaking
 * drafts are deleted later, in write(), after the question upsert: a Part 3 question that stays may
 * move away from a draft card deleted in the same import, and its stored link would block the delete.
 */
async function removeDrafts(tx: Transaction, drafts: Awaited<ReturnType<typeof checkSafety>>) {
  // Answers first: a model answer restricts deleting its prompt or question.
  if (drafts.speakingModelAnswers.length > 0) {
    await tx
      .delete(schema.speakingModelAnswers)
      .where(inArray(schema.speakingModelAnswers.id, drafts.speakingModelAnswers));
  }
  if (drafts.writingModelAnswers.length > 0) {
    await tx
      .delete(schema.writingModelAnswers)
      .where(inArray(schema.writingModelAnswers.id, drafts.writingModelAnswers));
  }
  if (drafts.writingPrompts.length > 0) {
    await tx
      .delete(schema.writingPrompts)
      .where(inArray(schema.writingPrompts.id, drafts.writingPrompts));
  }
  if (drafts.readingTests.length > 0) {
    await tx
      .delete(schema.readingTests)
      .where(inArray(schema.readingTests.id, drafts.readingTests));
  }
  if (drafts.readingPassages.length > 0) {
    await tx
      .delete(schema.readingPassages)
      .where(inArray(schema.readingPassages.id, drafts.readingPassages));
  }
  if (drafts.senses.length > 0) {
    await tx.delete(schema.senses).where(inArray(schema.senses.id, drafts.senses));
  }
  if (drafts.items.length > 0) {
    await tx
      .delete(schema.itemSlugHistory)
      .where(inArray(schema.itemSlugHistory.itemId, drafts.items));
    await tx.delete(schema.senses).where(inArray(schema.senses.itemId, drafts.items));
    await tx.delete(schema.languageItems).where(inArray(schema.languageItems.id, drafts.items));
  }
}

// ── Writing ────────────────────────────────────────────────────────────────────────────────

async function write(
  tx: Transaction,
  rows: ContentRows,
  drafts: Awaited<ReturnType<typeof checkSafety>>,
) {
  await upsert(tx, schema.contentSources, rows.sources, ["id"]);

  // Self-references (replaced_by) are set in a second pass, once every target row exists.
  // A changed item gets a new timestamp and loses its release, so the release recorded at the
  // end of this import is stamped on exactly the items it inserted or changed.
  await upsert(
    tx,
    schema.languageItems,
    rows.items.map(({ replacedBy: _, ...item }) => item),
    ["id"],
    { updatedAt: sql`now()`, releaseId: sql`null` },
  );
  await setReplacements(tx, schema.languageItems, rows.items);

  await upsert(tx, schema.itemSlugHistory, rows.slugHistory, ["slug"]);
  await deleteStale(tx, schema.itemSlugHistory, ["slug"], rows.slugHistory);

  await upsert(tx, schema.itemForms, rows.forms, ["itemId", "normalized"]);
  await deleteStale(tx, schema.itemForms, ["itemId", "normalized"], rows.forms);

  await upsert(
    tx,
    schema.senses,
    rows.senses.map(({ replacedBy: _, ...sense }) => sense),
    ["id"],
  );
  await setReplacements(tx, schema.senses, rows.senses);

  await upsert(tx, schema.linkerDetails, rows.linkers, ["senseId"]);
  await deleteStale(tx, schema.linkerDetails, ["senseId"], rows.linkers);

  // Children in dependency order: patterns point at mistakes, examples at collocations and
  // patterns. Stale rows are deleted in the reverse order, after the rows pointing at them moved.
  await upsert(tx, schema.mistakes, rows.mistakes, ["id"]);
  await upsert(tx, schema.collocations, rows.collocations, ["id"]);
  await upsert(tx, schema.prepositionPatterns, rows.prepositionPatterns, ["id"]);
  await upsert(tx, schema.examples, rows.examples, ["id"]);
  await upsert(tx, schema.frames, rows.frames, ["id"]);
  await deleteStale(tx, schema.examples, ["id"], rows.examples);
  await deleteStale(tx, schema.frames, ["id"], rows.frames);
  await deleteStale(tx, schema.prepositionPatterns, ["id"], rows.prepositionPatterns);
  await deleteStale(tx, schema.collocations, ["id"], rows.collocations);
  await deleteStale(tx, schema.mistakes, ["id"], rows.mistakes);

  const relationKey = ["fromSenseId", "toSenseId", "type"] as const;
  await upsert(tx, schema.senseRelations, rows.relations, [...relationKey]);
  await deleteStale(tx, schema.senseRelations, [...relationKey], rows.relations);

  await upsert(tx, schema.intents, rows.intents, ["id"]);
  await upsert(tx, schema.intentTriggers, rows.intentTriggers, ["intentId", "normalized"]);
  await deleteStale(tx, schema.intentTriggers, ["intentId", "normalized"], rows.intentTriggers);
  await upsert(tx, schema.intentEntries, rows.intentEntries, ["intentId", "senseId"]);
  await deleteStale(tx, schema.intentEntries, ["intentId", "senseId"], rows.intentEntries);
  await deleteStale(tx, schema.intents, ["id"], rows.intents);

  // Prompts before their model answers (FK). Removal happens only in removeDrafts, never here:
  // learner attempts reference prompts. Both are written before stale sources are deleted.
  await upsert(
    tx,
    schema.writingPrompts,
    rows.writingPrompts.map(({ replacedBy: _, ...prompt }) => prompt),
    ["id"],
    { updatedAt: sql`now()` },
  );
  await setReplacements(tx, schema.writingPrompts, rows.writingPrompts);
  await upsert(
    tx,
    schema.writingModelAnswers,
    rows.writingModelAnswers.map(({ replacedBy: _, ...answer }) => answer),
    ["id"],
    { updatedAt: sql`now()` },
  );
  await setReplacements(tx, schema.writingModelAnswers, rows.writingModelAnswers);

  await writeSpeaking(tx, rows, drafts.speakingQuestions);

  await upsert(
    tx,
    schema.readingPassages,
    rows.readingPassages.map(({ replacedBy: _, ...passage }) => passage),
    ["id"],
    { updatedAt: sql`now()` },
  );
  await setReplacements(tx, schema.readingPassages, rows.readingPassages);
  await upsert(tx, schema.readingTests, rows.readingTests, ["id"], { updatedAt: sql`now()` });

  await deleteStale(tx, schema.contentSources, ["id"], rows.sources);
  await rebuildSearchVectors(tx);
}

/**
 * Speaking questions in ID order, so cards are written before the Part 3 questions that link to
 * them, even when the upsert is split across statements. Draft questions are deleted after the
 * upsert (a kept Part 3 question may have moved off a card deleted here), Part 3 first, because a
 * Part 3 question's link restricts deleting its card. Removal happens only here, never through
 * deleteStale: learner attempts reference questions.
 */
async function writeSpeaking(tx: Transaction, rows: ContentRows, drafts: string[]) {
  await upsert(
    tx,
    schema.speakingQuestions,
    rows.speakingQuestions.map(({ replacedBy: _, ...question }) => question),
    ["id"],
    { updatedAt: sql`now()` },
  );
  await setReplacements(tx, schema.speakingQuestions, rows.speakingQuestions);
  await upsert(
    tx,
    schema.speakingModelAnswers,
    rows.speakingModelAnswers.map(({ replacedBy: _, ...answer }) => answer),
    ["id"],
    { updatedAt: sql`now()` },
  );
  await setReplacements(tx, schema.speakingModelAnswers, rows.speakingModelAnswers);
  if (drafts.length === 0) return;
  await tx
    .delete(schema.speakingQuestions)
    .where(
      and(
        inArray(schema.speakingQuestions.id, drafts),
        eq(schema.speakingQuestions.part, "part_3"),
      ),
    );
  await tx.delete(schema.speakingQuestions).where(inArray(schema.speakingQuestions.id, drafts));
}

/** Rows per statement, well under PostgreSQL's 65,535 parameter limit. */
const PARAMETER_BUDGET = 30_000;

/**
 * INSERT … ON CONFLICT DO UPDATE, updating only rows whose values differ, so unchanged rows are
 * left alone and their timestamps keep meaning something.
 */
async function upsert<T extends PgTable>(
  tx: Transaction,
  table: T,
  rows: T["$inferInsert"][],
  key: (keyof T["$inferInsert"] & string)[],
  extraSet: Record<string, SQL> = {},
) {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0] as object).filter((column) => !key.includes(column as never));
  const name = getTableName(table);
  const set: Record<string, SQL> = { ...extraSet };
  for (const column of columns) set[column] = sql.raw(`excluded."${snake(column)}"`);
  const changed =
    columns.length === 0
      ? undefined
      : sql.raw(
          `(${columns.map((c) => `"${name}"."${snake(c)}"`).join(", ")}) is distinct from (${columns
            .map((c) => `excluded."${snake(c)}"`)
            .join(", ")})`,
        );
  const tableColumns = getTableColumns(table) as Record<string, never>;
  const target = key.map((column) => tableColumns[column]!);
  const perStatement = Math.max(1, Math.floor(PARAMETER_BUDGET / (columns.length + key.length)));

  for (let start = 0; start < rows.length; start += perStatement) {
    const query = tx.insert(table).values(rows.slice(start, start + perStatement) as never);
    if (columns.length === 0) await query.onConflictDoNothing();
    else await query.onConflictDoUpdate({ target, set, setWhere: changed });
  }
}

/** Deletes rows whose key isn't among `rows`. With no rows, empties the table. */
async function deleteStale<T extends PgTable>(
  tx: Transaction,
  table: T,
  key: (keyof T["$inferInsert"] & string)[],
  rows: T["$inferInsert"][],
) {
  const tableColumns = getTableColumns(table) as Record<string, never>;
  const columns = sql.join(
    key.map((column) => tableColumns[column]!),
    sql`, `,
  );
  if (rows.length === 0) {
    await tx.delete(table);
    return;
  }
  if (key.length === 1) {
    const values = rows.map((row) => (row as Record<string, unknown>)[key[0]!]);
    await tx.delete(table).where(notInArray(tableColumns[key[0]!]!, values as never[]));
    return;
  }
  const tuples = sql.join(
    rows.map(
      (row) =>
        sql`(${sql.join(
          key.map((column) => sql`${(row as Record<string, unknown>)[column]}`),
          sql`, `,
        )})`,
    ),
    sql`, `,
  );
  await tx.delete(table).where(sql`(${columns}) not in (${tuples})`);
}

/** Second pass for `replaced_by`, which may point at rows written in the same import. */
async function setReplacements(
  tx: Transaction,
  table:
    | typeof schema.languageItems
    | typeof schema.senses
    | typeof schema.writingPrompts
    | typeof schema.writingModelAnswers
    | typeof schema.speakingQuestions
    | typeof schema.speakingModelAnswers
    | typeof schema.readingPassages,
  rows: { id: string; replacedBy?: string | null }[],
) {
  const replaced = rows.filter((row) => row.replacedBy);
  for (const row of replaced) {
    await tx
      .update(table)
      .set({ replacedBy: row.replacedBy })
      .where(
        sql`${table.id} = ${row.id} and ${table.replacedBy} is distinct from ${row.replacedBy}`,
      );
  }
  const ids = replaced.map((row) => row.id);
  await tx
    .update(table)
    .set({ replacedBy: null })
    .where(
      ids.length > 0
        ? sql`${table.replacedBy} is not null and ${notInArray(table.id, ids)}`
        : sql`${table.replacedBy} is not null`,
    );
}

/** Full-text search over a sense's definition, notes and examples ('english' configuration). */
async function rebuildSearchVectors(tx: Transaction) {
  await tx.execute(sql`
    with document as (
      select s.id, to_tsvector('english',
        concat_ws(' ', s.label, s.definition, s.best_when, s.avoid_when, s.skill_note,
          (select string_agg(e.text, ' ' order by e.position) from examples e where e.sense_id = s.id))
      ) as vector
      from senses s
    )
    update senses set search_vector = document.vector
    from document
    where senses.id = document.id and senses.search_vector is distinct from document.vector
  `);
}

function snake(column: string) {
  return column.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function countRows(content: ValidatedContent, rows: ContentRows) {
  const byStatus = (status: string) =>
    content.items.filter((item) => item.status === status).length;
  return {
    items: rows.items.length,
    published: byStatus("published"),
    draft: byStatus("draft"),
    retired: byStatus("retired"),
    senses: rows.senses.length,
    examples: rows.examples.length,
    collocations: rows.collocations.length,
    prepositionPatterns: rows.prepositionPatterns.length,
    frames: rows.frames.length,
    mistakes: rows.mistakes.length,
    relations: rows.relations.filter((relation) => !relation.isInverse).length,
    intents: rows.intents.length,
    writingPrompts: rows.writingPrompts.length,
    writingModelAnswers: rows.writingModelAnswers.length,
    speakingQuestions: rows.speakingQuestions.length,
    speakingModelAnswers: rows.speakingModelAnswers.length,
    readingPassages: rows.readingPassages.length,
    readingTests: rows.readingTests.length,
  };
}
