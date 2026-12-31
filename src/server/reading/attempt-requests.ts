import "server-only";

import { z } from "zod";

import { KEY_PATTERN } from "@/language/schema/content";
import { ANSWER_MAX_CHARS, PASSAGE_QUESTIONS, TEST_PASSAGES } from "@/reading/schema/vocabulary";

const MAX_KEY_CHARS = 160;
const MAX_ANSWERS = PASSAGE_QUESTIONS[1];

/**
 * Room for an answer to every question, at 6 bytes of JSON for each character (`\u0001`), with its
 * question's ID and quotes.
 */
export const MAX_ANSWERS_BODY_BYTES =
  MAX_ANSWERS * (6 * ANSWER_MAX_CHARS + MAX_KEY_CHARS + 8) + 1024;

/** The body of POST /api/reading/attempts. Strict, so a user ID or any other field is refused. */
export const startReadingAttemptSchema = z.strictObject({
  passageId: z.string().max(MAX_KEY_CHARS).regex(KEY_PATTERN),
});

/** Less than PostgreSQL's largest integer, because a save stores `revision + 1`. */
const revision = z.int().min(0).max(2_147_483_646);

/** How long the learner's timer has run (P33.3). Left out when it hasn't: the stored time stays. */
const elapsedSeconds = z.int().min(0).max(2_147_483_646).optional();

/**
 * The body of PATCH /api/reading/attempts/[id]: every answer the learner has given, by question ID,
 * and the revision they are based on. A blank answer is stored as none. What PostgreSQL can't hold
 * is repaired rather than refused, as in a Writing draft (src/server/writing/attempt-requests.ts).
 */
export const saveAnswersSchema = z.strictObject({
  answers: z
    .record(z.string().max(MAX_KEY_CHARS).regex(KEY_PATTERN), z.string().max(ANSWER_MAX_CHARS))
    .refine((answers) => Object.keys(answers).length <= MAX_ANSWERS)
    .transform((answers) =>
      Object.fromEntries(
        Object.entries(answers)
          .map(([id, answer]) => [id, answer.replaceAll("\0", "").toWellFormed()] as const)
          .filter(([, answer]) => answer.trim() !== ""),
      ),
    ),
  revision,
  elapsedSeconds,
});

/** The body of POST /api/reading/attempts/[id]/check: the save to mark (P31.4), and the final time. */
export const checkAttemptSchema = z.strictObject({ revision, elapsedSeconds });

/** The body of POST /api/reading/sittings (Phase 35). */
export const startSittingSchema = z.strictObject({
  testId: z.string().max(MAX_KEY_CHARS).regex(KEY_PATTERN),
});

/** The body of POST /api/reading/sittings/[id]/check: the save to mark for each attempt, by its ID. */
export const handInSittingSchema = z.strictObject({
  revisions: z
    .record(z.uuid(), revision)
    .refine((revisions) => Object.keys(revisions).length === TEST_PASSAGES),
});
