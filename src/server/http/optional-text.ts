import "server-only";

import { z } from "zod";

/**
 * Optional text a learner wrote, such as notes. Limited before trimming, then repaired rather than
 * refused, because the learner can't see what is wrong: NUL, which PostgreSQL can't hold, is
 * removed, and half of a surrogate pair becomes U+FFFD. Null when nothing is left.
 */
export const optionalText = (maxChars: number) =>
  z
    .string()
    .max(maxChars)
    .transform((text) => text.replaceAll("\0", "").toWellFormed().trim() || null)
    .nullable()
    .optional();
