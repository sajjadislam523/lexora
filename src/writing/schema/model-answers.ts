/**
 * The Writing model-answer format: the shape of each `content/writing/model-answers/*.yaml` file
 * (see content/README.md → Writing model answers). Zod checks one file at a time, including where
 * each annotation's phrase sits in the answer. Rules that span files (the prompt it answers, the
 * senses it links, length against the prompt, sources, replacements) live in the validator,
 * src/server/content/validate.ts.
 *
 * Objects are strict, so a misspelt field is an error instead of being silently ignored.
 */
import { z } from "zod";

import {
  checkUnique,
  counted,
  key,
  prose,
  reviewSchema,
  senseRef,
} from "@/language/schema/content";
import { CONTENT_STATUSES } from "@/language/schema/vocabulary";

import {
  ANNOTATION_KINDS,
  ESTIMATED_BANDS,
  MODEL_ANSWER_COUNTS,
  MODEL_ANSWER_LIMITS,
  SENSE_ANNOTATION_KINDS,
  WRITING_TASK_DEFAULTS,
  type AnnotationKind,
} from "./vocabulary";

/** One note on a phrase of a model answer. Speaking's answers use it too (src/speaking/schema). */
export const annotationSchema = z.strictObject({
  /** Unique within the answer. */
  id: key,
  /** Quoted exactly as it appears in the answer: same case, whole words, once. */
  phrase: prose(MODEL_ANSWER_LIMITS.phraseWords),
  kind: z.enum(ANNOTATION_KINDS),
  /** Why the phrase works here. */
  note: prose(MODEL_ANSWER_LIMITS.noteWords),
  /** The sense this phrase uses, for vocabulary and linking annotations. */
  sense: senseRef.optional(),
});

/** Where an annotation's phrase sits: its paragraph and character offsets within it. */
export type AnnotationSpan = { paragraph: number; start: number; end: number };

export type AnnotationLocation =
  | { status: "found"; span: AnnotationSpan }
  | { status: "missing" }
  | { status: "repeated"; count: number };

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** Whole-word occurrences of `phrase` (exact case) in each paragraph. */
function occurrences(paragraphs: readonly string[], phrase: string): AnnotationSpan[] {
  const spans: AnnotationSpan[] = [];
  for (const [paragraph, text] of paragraphs.entries()) {
    for (let start = text.indexOf(phrase); start !== -1; start = text.indexOf(phrase, start + 1)) {
      const end = start + phrase.length;
      const before = text[start - 1];
      const after = text[end];
      const wholeWords =
        (before === undefined || !WORD_CHARACTER.test(before)) &&
        (after === undefined || !WORD_CHARACTER.test(after));
      if (wholeWords) spans.push({ paragraph, start, end });
    }
  }
  return spans;
}

/**
 * Finds each annotation's phrase in the answer. An annotation is located only when its phrase
 * occurs exactly once, as whole words with the same case; the viewer (P10.8) and the importer
 * (P8.10a) use the same spans.
 */
export function locateAnnotations(
  paragraphs: readonly string[],
  annotations: readonly { phrase: string }[],
): AnnotationLocation[] {
  return annotations.map(({ phrase }) => {
    const spans = occurrences(paragraphs, phrase);
    if (spans.length === 0) return { status: "missing" };
    if (spans.length > 1) return { status: "repeated", count: spans.length };
    return { status: "found", span: spans[0]! };
  });
}

const senseKinds: readonly AnnotationKind[] = SENSE_ANNOTATION_KINDS;
const promptPrefixes = Object.values(WRITING_TASK_DEFAULTS).map((task) => task.idPrefix);

/** The notes' own rules: unique IDs, senses only where allowed, and phrases found once, apart. */
export function checkAnnotations(
  answer: { paragraphs: string[]; annotations: WritingAnnotationFile[] },
  ctx: z.core.$RefinementCtx,
) {
  checkUnique(
    ctx,
    answer.annotations.map((a) => a.id),
    "annotation id",
    (i) => ["annotations", i, "id"],
  );

  for (const [i, annotation] of answer.annotations.entries()) {
    if (annotation.sense !== undefined && !senseKinds.includes(annotation.kind)) {
      ctx.addIssue({
        code: "custom",
        path: ["annotations", i, "sense"],
        message: "only vocabulary and linking annotations link to a sense",
      });
    }
  }

  const located: { id: string; span: AnnotationSpan }[] = [];
  const locations = locateAnnotations(answer.paragraphs, answer.annotations);
  for (const [i, location] of locations.entries()) {
    const annotation = answer.annotations[i]!;
    const path = ["annotations", i, "phrase"];
    if (location.status === "missing") {
      ctx.addIssue({
        code: "custom",
        path,
        message: `"${annotation.phrase}" doesn't occur in the answer (exact case, whole words)`,
      });
    } else if (location.status === "repeated") {
      ctx.addIssue({
        code: "custom",
        path,
        message: `"${annotation.phrase}" occurs ${location.count} times; quote enough words to make it unique`,
      });
    } else {
      const { span } = location;
      const other = located.find(
        (seen) =>
          seen.span.paragraph === span.paragraph &&
          seen.span.start < span.end &&
          span.start < seen.span.end,
      );
      if (other) {
        ctx.addIssue({ code: "custom", path, message: `overlaps annotation "${other.id}"` });
      }
      located.push({ id: annotation.id, span });
    }
  }
}

export const writingModelAnswerSchema = z
  .strictObject({
    /** Permanent: `<prompt id>-<suffix>`, equal to the file name. */
    id: key,
    /** The writing prompt this answers. */
    prompt: key,
    status: z.enum(CONTENT_STATUSES),
    /** For retired answers: the published answer to the same task that replaces it. */
    replaced_by: key.optional(),
    /** An editorial entry in `sources.yaml`: model answers are original. */
    source: key,
    review: reviewSchema,
    /** Lexora's editorial estimate (6–9 in half steps), never an official IELTS score. */
    estimated_band: z
      .literal(ESTIMATED_BANDS, { error: `must be one of ${ESTIMATED_BANDS.join(", ")}` })
      .optional(),
    /** An optional editorial introduction shown before the answer; not part of its length. */
    intro: prose(MODEL_ANSWER_LIMITS.introWords).optional(),
    /** The answer, one entry per paragraph. */
    paragraphs: counted(
      prose(MODEL_ANSWER_LIMITS.paragraphWords),
      MODEL_ANSWER_COUNTS.paragraphs,
      "paragraphs",
    ),
    annotations: counted(annotationSchema, MODEL_ANSWER_COUNTS.annotations, "annotations"),
  })
  .superRefine((answer, ctx) => {
    if (!promptPrefixes.some((prefix) => answer.prompt.startsWith(prefix))) {
      ctx.addIssue({
        code: "custom",
        path: ["prompt"],
        message: "must be a writing prompt ID (task-1-… or task-2-…)",
      });
    }
    if (!answer.id.startsWith(`${answer.prompt}-`)) {
      ctx.addIssue({
        code: "custom",
        path: ["id"],
        message: `must start with the prompt ID: "${answer.prompt}-…"`,
      });
    }

    checkAnnotations(answer, ctx);
  });

export type WritingModelAnswerFile = z.output<typeof writingModelAnswerSchema>;
export type WritingAnnotationFile = z.output<typeof annotationSchema>;
