/**
 * The Speaking model-answer format: the shape of each `content/speaking/model-answers/*.yaml` file
 * (see content/README.md → Speaking model answers). Its notes are Writing's, with the same rules.
 * There is no estimated band: a text can't show fluency or pronunciation. Rules that span files
 * live in the validator, src/server/content/validate.ts.
 */
import { z } from "zod";

import { counted, key, prose, reviewSchema } from "@/language/schema/content";
import { CONTENT_STATUSES } from "@/language/schema/vocabulary";
import { annotationSchema, checkAnnotations } from "@/writing/schema/model-answers";
import { MODEL_ANSWER_LIMITS } from "@/writing/schema/vocabulary";

import { SPEAKING_MODEL_ANSWER_COUNTS } from "./vocabulary";

export const speakingModelAnswerSchema = z
  .strictObject({
    /** Permanent: `<question id>-<suffix>`, equal to the file name. */
    id: key,
    /** The Speaking question this answers. */
    question: key,
    status: z.enum(CONTENT_STATUSES),
    /** For retired answers: the published answer to the same part that replaces it. */
    replaced_by: key.optional(),
    /** An editorial entry in `sources.yaml`: model answers are original. */
    source: key,
    review: reviewSchema,
    /** An optional editorial introduction shown before the answer; not part of its length. */
    intro: prose(MODEL_ANSWER_LIMITS.introWords).optional(),
    /** What the speaker says, one entry per paragraph. */
    paragraphs: counted(
      prose(MODEL_ANSWER_LIMITS.paragraphWords),
      SPEAKING_MODEL_ANSWER_COUNTS.paragraphs,
      "paragraphs",
    ),
    annotations: counted(annotationSchema, SPEAKING_MODEL_ANSWER_COUNTS.annotations, "annotations"),
  })
  .superRefine((answer, ctx) => {
    if (!answer.id.startsWith(`${answer.question}-`)) {
      ctx.addIssue({
        code: "custom",
        path: ["id"],
        message: `must start with the question ID: "${answer.question}-…"`,
      });
    }
    checkAnnotations(answer, ctx);
  });

export type SpeakingModelAnswerFile = z.output<typeof speakingModelAnswerSchema>;
