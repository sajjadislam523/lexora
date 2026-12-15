/**
 * The Speaking question format: the shape of each `content/speaking/part-<n>/*.yaml` file (see
 * content/README.md → Speaking questions). Zod checks one file at a time. Rules that span files
 * (unique IDs and questions, sources, replacements, the Part 3 link to its Part 2 card) live in
 * the validator, src/server/content/validate.ts.
 *
 * Objects are strict, so a misspelt field, or a field that belongs to another part, is an error.
 */
import { z } from "zod";

import {
  checkUnique,
  counted,
  key,
  prose,
  reviewSchema,
  wholeNumber,
} from "@/language/schema/content";
import { CONTENT_STATUSES, TOPICS } from "@/language/schema/vocabulary";

import {
  CUE_CARD_POINTS,
  FOLLOW_UPS,
  PREPARATION_SECONDS_RANGE,
  SPEAKING_DIFFICULTIES,
  SPEAKING_LIMITS,
  SPEAKING_PART_DEFAULTS,
  SPEAKING_SECONDS_RANGE,
  type SpeakingPart,
} from "./vocabulary";

function commonFields<P extends SpeakingPart>(part: P) {
  return {
    part: z.literal(part),
    /** Permanent: `part-1-…`, `part-2-…` or `part-3-…`, equal to the file name. */
    id: key,
    topic: z.enum(TOPICS),
    difficulty: z.enum(SPEAKING_DIFFICULTIES),
    status: z.enum(CONTENT_STATUSES),
    /** For retired questions: the published question of the same part that replaces it. */
    replaced_by: key.optional(),
    /** An editorial entry in `sources.yaml`: questions are original. */
    source: key,
    review: reviewSchema,
    /** The question as the examiner would ask it, or a cue card's main task line. */
    question: prose(SPEAKING_LIMITS.questionWords),
    /** Optional further questions on the same idea, asked after the answer. */
    follow_ups: counted(prose(SPEAKING_LIMITS.followUpWords), FOLLOW_UPS, "follow-ups").default([]),
    speaking_seconds: wholeNumber(SPEAKING_SECONDS_RANGE).default(
      SPEAKING_PART_DEFAULTS[part].speakingSeconds,
    ),
  };
}

type Question = { id: string; question: string; follow_ups: string[] };

/** Per-file rules every part shares: the ID prefix and follow-ups that add something. */
function checkQuestion(part: SpeakingPart) {
  const { idPrefix, label } = SPEAKING_PART_DEFAULTS[part];
  return (data: Question, ctx: z.core.$RefinementCtx) => {
    if (!data.id.startsWith(idPrefix)) {
      ctx.addIssue({
        code: "custom",
        path: ["id"],
        message: `must start with "${idPrefix}" for a ${label}`,
      });
    }
    checkUnique(ctx, data.follow_ups, "follow-up", (i) => ["follow_ups", i]);
    const question = data.question.trim().toLowerCase();
    for (const [i, followUp] of data.follow_ups.entries()) {
      if (followUp.trim().toLowerCase() === question) {
        ctx.addIssue({
          code: "custom",
          path: ["follow_ups", i],
          message: "repeats the main question",
        });
      }
    }
  };
}

const partOneSchema = z.strictObject(commonFields("part_1")).superRefine(checkQuestion("part_1"));

const partTwoSchema = z
  .strictObject({
    ...commonFields("part_2"),
    /** What the answer should cover, in order. */
    cue_card_points: counted(prose(SPEAKING_LIMITS.cueCardPointWords), CUE_CARD_POINTS, "points"),
    preparation_seconds: wholeNumber(PREPARATION_SECONDS_RANGE).default(
      SPEAKING_PART_DEFAULTS.part_2.preparationSeconds,
    ),
  })
  .superRefine((card, ctx) => {
    checkQuestion("part_2")(card, ctx);
    checkUnique(ctx, card.cue_card_points, "point", (i) => ["cue_card_points", i]);
  });

const partThreeSchema = z
  .strictObject({
    ...commonFields("part_3"),
    /** The Part 2 card this discussion follows on from. */
    related_question: key.refine(
      (id) => id.startsWith(SPEAKING_PART_DEFAULTS.part_2.idPrefix),
      "must be a Part 2 card ID (part-2-…)",
    ),
  })
  .superRefine(checkQuestion("part_3"));

export const speakingQuestionSchema = z.discriminatedUnion("part", [
  partOneSchema,
  partTwoSchema,
  partThreeSchema,
]);

export type SpeakingQuestionFile = z.output<typeof speakingQuestionSchema>;
export type PartOneQuestionFile = Extract<SpeakingQuestionFile, { part: "part_1" }>;
export type PartTwoCardFile = Extract<SpeakingQuestionFile, { part: "part_2" }>;
export type PartThreeQuestionFile = Extract<SpeakingQuestionFile, { part: "part_3" }>;
