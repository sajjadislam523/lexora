import "server-only";

import { z } from "zod";

import { KEY_PATTERN } from "@/language/schema/content";
import { WRITING_ATTEMPT_LIMITS } from "@/writing/schema/vocabulary";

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
