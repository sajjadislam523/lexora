/** Rows for the Reading Lab's tests against PostgreSQL: a published, a draft and a retired passage. */
import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";

import { PUBLISHED_PASSAGE, readingFixtures } from "./reading-fixture";

type Db = typeof import("@/server/db/client").db;
type Schema = typeof import("@/server/db/schema");

const file = readingFixtures()[PUBLISHED_PASSAGE]!;

/** The right answer to each question of the fixture. */
export const RIGHT_ANSWERS: Record<string, string> = Object.fromEntries(
  file.groups.flatMap((group: { questions: Record<string, unknown>[] }) =>
    group.questions.map((q) => [q.id, q.answer ?? (q.accept as string[])[0]]),
  ),
);
export const QUESTION_COUNT = Object.keys(RIGHT_ANSWERS).length;

/** Shown only after checking, like the answer key. */
export const EXPRESSIONS = [{ phrase: "grey stone", sense: "it-only-sense.after-checking" }];

/** Text that only the answer key holds: the reason, a second accepted answer, a linked meaning, and their
 * field names. */
export const KEY_ONLY = [
  file.groups[0].questions[0].reason,
  "gray stone",
  EXPRESSIONS[0]!.sense,
] as string[];
export const KEY_FIELDS = ["reason", "evidence", "accept", "expressions"];

export function passageRows() {
  const run = randomUUID().slice(0, 8);
  const sourceId = `it-source-${run}`;
  const ids = {
    published: `it-reading-${run}`,
    draft: `it-reading-draft-${run}`,
    retired: `it-reading-retired-${run}`,
  };
  return {
    ids,
    async add(db: Db, schema: Schema) {
      await db.insert(schema.contentSources).values({
        id: sourceId,
        name: "Integration test",
        kind: "editorial",
        licence: "LicenseRef-Test",
        permittedUses: ["definitions"],
      });
      await db.insert(schema.readingPassages).values(
        (["published", "draft", "retired"] as const).map((status) => ({
          id: ids[status],
          title: `The harbour, ${status}`,
          summary: file.summary,
          topic: file.topic,
          difficulty: file.difficulty,
          paragraphs: file.paragraphs,
          questionGroups: file.groups,
          expressions: EXPRESSIONS,
          suggestedMinutes: 20,
          status,
          sourceId,
          authoredBy: "test",
        })),
      );
    },
    async remove(db: Db, schema: Schema) {
      const own = Object.values(ids);
      await db.delete(schema.readingAttempts).where(inArray(schema.readingAttempts.passageId, own));
      await db.delete(schema.readingPassages).where(inArray(schema.readingPassages.id, own));
      await db.delete(schema.contentSources).where(eq(schema.contentSources.id, sourceId));
    },
  };
}
