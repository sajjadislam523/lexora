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
