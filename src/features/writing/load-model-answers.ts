import "server-only";

import { languageContent } from "@/language";
import { languageHref } from "@/language/links";
import { showDrafts } from "@/server/content/draft-preview";
import {
  listWritingModelAnswers,
  type WritingModelAnswer,
} from "@/server/repositories/writing-model-answers";
import { locateAnnotations, type AnnotationSpan } from "@/writing/schema/model-answers";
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
  status: WritingModelAnswer["status"];
  paragraphs: string[];
  notes: ModelAnswerNote[];
};

/** Splits stored content on blank lines, as the importer joined it (P8.10a). */
export function modelAnswerParagraphs(content: string): string[] {
  return content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/**
 * Builds what the attempt page shows from the stored answers and the senses that are still
 * published. Pure, so it is tested without a database.
 */
export function modelAnswerViews(
  answers: readonly WritingModelAnswer[],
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
      estimatedBand: answer.estimatedBand,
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

/**
 * A prompt's model answers as the attempt page shows them, or null when they couldn't be read, so
 * the attempt still opens without them. Drafts only in local draft preview.
 */
export async function loadModelAnswers(promptId: string): Promise<ModelAnswerView[] | null> {
  try {
    const answers = await listWritingModelAnswers(promptId, { includeDrafts: showDrafts() });
    const senseIds = [
      ...new Set(answers.flatMap((answer) => answer.annotations.flatMap((a) => a.sense ?? []))),
    ];
    const summaries = await languageContent.getSenseSummaries(senseIds);
    const senses = new Map(summaries.map((summary) => [summary.senseId, summary]));
    return modelAnswerViews(answers, senses);
  } catch (error) {
    console.error("Model answers failed to load", error instanceof Error ? error.name : "error");
    return null;
  }
}
