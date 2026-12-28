import { languageHref } from "@/language/links";
import {
  locateAnnotations,
  type AnnotationSpan,
  type WritingAnnotationFile,
} from "@/writing/schema/model-answers";
import type { AnnotationKind } from "@/writing/schema/vocabulary";

/** One note on a model answer, placed in its paragraph when its phrase is found once. */
export type ModelAnswerNote = {
  id: string;
  phrase: string;
  kind: AnnotationKind;
  note: string;
  /** Null when the phrase isn't found exactly once; the note still shows, without a mark. */
  span: AnnotationSpan | null;
  /** The language page for the sense the phrase uses, while that sense is published. */
  link: { href: string; label: string } | null;
};

export type ModelAnswerView = {
  id: string;
  intro: string | null;
  estimatedBand: number | null;
  status: "published" | "draft";
  paragraphs: string[];
  notes: ModelAnswerNote[];
};

/** A stored answer, from either lab's repository. */
export type StoredModelAnswer = Pick<ModelAnswerView, "id" | "intro" | "status"> & {
  /** The paragraphs joined by blank lines. */
  content: string;
  annotations: WritingAnnotationFile[];
  /** Writing only: a text can't show the level of a spoken answer. */
  estimatedBand?: number | null;
};

/** Splits stored content on blank lines, as the importer joined it. */
export function modelAnswerParagraphs(content: string): string[] {
  return content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/**
 * Builds what an attempt's page shows from the stored answers and the senses that are still
 * published. Pure, so it is tested without a database.
 */
export function modelAnswerViews(
  answers: readonly StoredModelAnswer[],
  senses: ReadonlyMap<
    string,
    { slug: string; senseId: string; headword: string; senseLabel?: string }
  >,
): ModelAnswerView[] {
  return answers.map((answer) => {
    const paragraphs = modelAnswerParagraphs(answer.content);
    const locations = locateAnnotations(paragraphs, answer.annotations);
    return {
      id: answer.id,
      intro: answer.intro,
      estimatedBand: answer.estimatedBand ?? null,
      status: answer.status,
      paragraphs,
      notes: answer.annotations.map((annotation, index) => {
        const location = locations[index];
        const sense = annotation.sense ? senses.get(annotation.sense) : undefined;
        return {
          id: annotation.id,
          phrase: annotation.phrase,
          kind: annotation.kind,
          note: annotation.note,
          span: location?.status === "found" ? location.span : null,
          link: sense
            ? {
                href: languageHref(sense.slug, { id: sense.senseId, label: sense.senseLabel }),
                label: sense.headword,
              }
            : null,
        };
      }),
    };
  });
}
