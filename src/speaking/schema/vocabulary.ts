/**
 * The closed value sets and limits of the Speaking content model (content/README.md → Speaking
 * questions) and of learners' attempts. Pure constants, like src/writing/schema/vocabulary.ts: the
 * content schema and the database enums (src/server/db/schema/speaking.ts) share them, so the lists
 * can't drift.
 */

export const SPEAKING_PARTS = ["part_1", "part_2", "part_3"] as const;
export type SpeakingPart = (typeof SPEAKING_PARTS)[number];

export const SPEAKING_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type SpeakingDifficulty = (typeof SPEAKING_DIFFICULTIES)[number];

/**
 * Per part: the ID prefix, the content folder, how the validator names it, and the default
 * timings. Only Part 2 has preparation time; Parts 1 and 3 are answered straight away.
 */
export const SPEAKING_PART_DEFAULTS = {
  part_1: {
    idPrefix: "part-1-",
    folder: "speaking/part-1",
    label: "Part 1 question",
    speakingSeconds: 30,
  },
  part_2: {
    idPrefix: "part-2-",
    folder: "speaking/part-2",
    label: "Part 2 card",
    preparationSeconds: 60,
    speakingSeconds: 120,
  },
  part_3: {
    idPrefix: "part-3-",
    folder: "speaking/part-3",
    label: "Part 3 question",
    speakingSeconds: 60,
  },
} as const satisfies Record<
  SpeakingPart,
  {
    idPrefix: string;
    folder: string;
    label: string;
    preparationSeconds?: number;
    speakingSeconds: number;
  }
>;

/** Inclusive `[min, max]` bounds, in seconds. */
export const PREPARATION_SECONDS_RANGE = [30, 120] as const;
export const SPEAKING_SECONDS_RANGE = [15, 180] as const;

/** Length limits, in words. */
export const SPEAKING_LIMITS = {
  questionWords: 40,
  cueCardPointWords: 15,
  followUpWords: 30,
} as const;

/** How many cue-card points a Part 2 card has, and how many follow-ups any question may have. */
export const CUE_CARD_POINTS = [3, 5] as const;
export const FOLLOW_UPS = [0, 4] as const;

// ── Attempts ───────────────────────────────────────────────────────────────────────────────

/**
 * Where a recording lives. Audio never reaches the server (SPEC S3): it stays in the browser, and
 * the database keeps only this and an opaque key.
 */
export const SPEAKING_AUDIO_STORAGE_TYPES = ["indexeddb"] as const;
export type SpeakingAudioStorageType = (typeof SPEAKING_AUDIO_STORAGE_TYPES)[number];

/** A self-assessed rating per criterion: a whole band, as in Writing. */
export const SPEAKING_RATING_RANGE = [1, 9] as const;

/**
 * Upper limits, in characters. The attempt endpoints (P11.7) validate with these; the database
 * checks in speaking.ts are the backstop and repeat the same numbers. 180 seconds of fast speech is
 * about 600 words, or 3,600 characters, so the transcript limit leaves a margin.
 */
export const SPEAKING_ATTEMPT_LIMITS = {
  transcriptChars: 5_000,
  notesChars: 2_000,
  audioKeyChars: 100,
} as const;

// ── Model answers ──────────────────────────────────────────────────────────────────────────

/** How long an answer to each part may be, in words, to fit its speaking time at a natural pace. */
export const SPEAKING_MODEL_ANSWER_WORDS = {
  part_1: [40, 90],
  part_2: [200, 290],
  part_3: [90, 160],
} as const satisfies Record<SpeakingPart, readonly [number, number]>;

export const SPEAKING_MODEL_ANSWER_COUNTS = {
  paragraphs: [1, 5],
  annotations: [3, 8],
} as const;
