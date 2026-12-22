import "server-only";

import { z } from "zod";

import { KEY_PATTERN } from "@/language/schema/content";
import { ASSESSMENT_SCORE_RANGE, WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

/**
 * Room for any text the editor allows. One UTF-16 unit, which is what the editor's limit counts,
 * takes at most 6 bytes of JSON (`\u0001`); the rest of the body is far under 1 KB.
 */
export const MAX_DRAFT_BODY_BYTES = 6 * WRITING_ATTEMPT_LIMITS.draftChars + 1024;

/**
 * The body of POST /api/writing/attempts. Strict, so a user ID, a status or any other field is
 * refused rather than ignored. The title is one line of text: control characters include the NUL
 * byte, which PostgreSQL rejects.
 */
export const startAttemptSchema = z.strictObject({
  promptId: z.string().max(160).regex(KEY_PATTERN),
  title: z
    .string()
    .trim()
    .min(1)
    .max(WRITING_ATTEMPT_LIMITS.titleChars)
    .regex(/^\P{Cc}+$/u)
    .optional(),
});

/** PostgreSQL's largest integer, less one because a save stores `revision + 1`. */
const wholeNumber = z.int().min(0).max(2_147_483_646);

/**
 * The body of PATCH /api/writing/attempts/[id]. An empty draft is valid: a learner may delete
 * everything.
 *
 * The text is stored as sent, spaces and line breaks included, apart from what PostgreSQL can't
 * hold: NUL is removed, and half of a surrogate pair becomes U+FFFD. They are repaired rather than
 * refused because the learner can't see them, so every later autosave would fail for no visible
 * reason.
 */
export const saveDraftSchema = z.strictObject({
  draft: z
    .string()
    .max(WRITING_ATTEMPT_LIMITS.draftChars)
    .transform((text) => text.replaceAll("\0", "").toWellFormed()),
  revision: wholeNumber,
  elapsedSeconds: wholeNumber.optional(),
});

/**
 * The body of POST /api/writing/attempts/[id]/complete (P10.9a): the attempt's total writing time.
 * The text isn't in it: the editor saves the draft first (P10.9b).
 */
export const completeAttemptSchema = z.strictObject({ elapsedSeconds: wholeNumber });

/** A self-assessment rating: a whole band, 1–9 (ASSESSMENT_SCORE_RANGE). */
const band = z.int().min(ASSESSMENT_SCORE_RANGE[0]).max(ASSESSMENT_SCORE_RANGE[1]);

/**
 * The body of POST /api/writing/attempts/[id]/assessments (P10.7a): all four ratings, and optional
 * notes. Strict, so a user ID or an attempt ID in the body is refused. The notes are limited before
 * trimming, then repaired as the draft is (NUL removed, half of a surrogate pair replaced), and
 * stored as null when nothing is left.
 */
export const assessmentSchema = z.strictObject({
  taskAchievementResponse: band,
  coherenceCohesion: band,
  lexicalResource: band,
  grammarAccuracy: band,
  notes: z
    .string()
    .max(WRITING_ATTEMPT_LIMITS.notesChars)
    .transform((text) => text.replaceAll("\0", "").toWellFormed().trim() || null)
    .nullable()
    .optional(),
});

/**
 * The body of POST /api/writing/analyze (P10.4b). The same repair as a saved draft, but each
 * character is replaced, never removed: the findings' offsets must fit the text the learner sees.
 */
export const analyzeSchema = z.strictObject({
  text: z
    .string()
    .max(WRITING_ATTEMPT_LIMITS.draftChars)
    .transform((text) => text.replaceAll("\0", "\uFFFD").toWellFormed()),
});
