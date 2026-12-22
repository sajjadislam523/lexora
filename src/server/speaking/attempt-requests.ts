import "server-only";

import { z } from "zod";

import { KEY_PATTERN } from "@/language/schema/content";
import { optionalText } from "@/server/http/optional-text";
import { MAX_RECORDING_SECONDS } from "@/speaking/recording";
import {
  SPEAKING_ATTEMPT_LIMITS,
  SPEAKING_AUDIO_STORAGE_TYPES,
  SPEAKING_RATING_RANGE,
} from "@/speaking/schema/vocabulary";

/**
 * Room for the longest transcript and notes: one UTF-16 unit takes at most 6 bytes of JSON
 * (`\u0001`), and the rest of the body is far under 1 KB.
 */
export const MAX_ATTEMPT_BODY_BYTES =
  6 * (SPEAKING_ATTEMPT_LIMITS.transcriptChars + SPEAKING_ATTEMPT_LIMITS.notesChars) + 1024;

const band = z.int().min(SPEAKING_RATING_RANGE[0]).max(SPEAKING_RATING_RANGE[1]);

/** What a learner can change later. Ratings are all four, or null for none. */
const editable = {
  transcript: optionalText(SPEAKING_ATTEMPT_LIMITS.transcriptChars),
  ratings: z
    .strictObject({
      fluencyRating: band,
      vocabularyRating: band,
      grammarRating: band,
      pronunciationRating: band,
    })
    .nullable()
    .optional(),
  notes: optionalText(SPEAKING_ATTEMPT_LIMITS.notesChars),
};

/**
 * The body of POST /api/speaking/attempts (P11.7a). Strict, so a user ID or audio data is refused
 * rather than ignored. The audio reference is the random UUID the browser stored the recording under
 * (P11.6a), and an attempt has one exactly when it has a duration.
 */
export const createAttemptSchema = z
  .strictObject({
    questionId: z.string().max(160).regex(KEY_PATTERN),
    durationSeconds: z.int().min(0).max(MAX_RECORDING_SECONDS),
    audio: z
      .strictObject({
        audioStorageType: z.enum(SPEAKING_AUDIO_STORAGE_TYPES),
        audioStorageKey: z.uuid(),
      })
      .nullable()
      .optional(),
    ...editable,
  })
  .refine(({ audio, durationSeconds }) => Boolean(audio) === durationSeconds > 0);

/** The body of PATCH /api/speaking/attempts/[id]. An omitted field keeps its value; null clears it. */
export const updateAttemptSchema = z.strictObject(editable);
