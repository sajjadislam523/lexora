/**
 * The closed value sets and limits of the Speaking content model (content/README.md → Speaking
 * questions). Pure constants, like src/writing/schema/vocabulary.ts: the content schema uses them
 * now, and the database enums will share them from P8.9b, so the lists can't drift.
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
