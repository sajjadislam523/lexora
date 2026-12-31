import "server-only";

import { createHash } from "node:crypto";

import { generateExercises } from "@/learning/exercises";
import { normaliseTerm } from "@/language/normalise";
import type { FramePartFile, ItemFile, SenseFile } from "@/language/schema/content";
import {
  INVERSE_RELATION,
  type RelationType,
  type ReviewLevel,
  type SlotType,
} from "@/language/schema/vocabulary";
import type * as schema from "@/server/db/schema";
import type { HighlightSpan, StoredFramePart } from "@/server/db/schema/language";

import { practiceMaterialFromContent } from "./practice";
import type { ValidatedContent } from "./validate";

/**
 * Turns validated content into database rows. Pure and deterministic: the same content always
 * produces the same rows in the same order, which is what makes the import repeatable.
 */

/**
 * Bump when the row-building rules change, so the next import runs even if content didn't.
 * 2: examples carry `practice` (Phase 5 Step 3). 3: senses carry `has_exercise` (Phase 7.4).
 * 4: Writing prompts and model answers (P8.10a). 5: Speaking questions (P8.10b).
 * 6: Writing prompts carry `essay_type` (P18.2). 7: examples carry `practice.order` (P19.1).
 * 8: mistakes carry `check` (Phase 21). 9: Speaking model answers (Phase 28).
 * 10: Reading passages (Phase 31). 11: Reading tests (Phase 35).
 */
export const IMPORTER_VERSION = 11;

type Insert<T extends { $inferInsert: unknown }> = T["$inferInsert"];

export type ContentRows = {
  sources: Insert<typeof schema.contentSources>[];
  items: Insert<typeof schema.languageItems>[];
  slugHistory: Insert<typeof schema.itemSlugHistory>[];
  forms: Insert<typeof schema.itemForms>[];
  senses: Insert<typeof schema.senses>[];
  linkers: Insert<typeof schema.linkerDetails>[];
  mistakes: Insert<typeof schema.mistakes>[];
  collocations: Insert<typeof schema.collocations>[];
  prepositionPatterns: Insert<typeof schema.prepositionPatterns>[];
  examples: Insert<typeof schema.examples>[];
  frames: Insert<typeof schema.frames>[];
  relations: Insert<typeof schema.senseRelations>[];
  intents: Insert<typeof schema.intents>[];
  intentTriggers: Insert<typeof schema.intentTriggers>[];
  intentEntries: Insert<typeof schema.intentEntries>[];
  writingPrompts: Insert<typeof schema.writingPrompts>[];
  writingModelAnswers: Insert<typeof schema.writingModelAnswers>[];
  speakingQuestions: Insert<typeof schema.speakingQuestions>[];
  speakingModelAnswers: Insert<typeof schema.speakingModelAnswers>[];
  readingPassages: Insert<typeof schema.readingPassages>[];
  readingTests: Insert<typeof schema.readingTests>[];
};

export function senseId(item: ItemFile, sense: SenseFile) {
  return `${item.id}.${sense.key}`;
}

export function childId(sense: string, local: string) {
  return `${sense}:${local}`;
}

export function buildRows(content: ValidatedContent): ContentRows {
  const rows: ContentRows = {
    sources: content.sources.map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.kind,
      licence: source.licence,
      licenceUrl: source.licence_url ?? null,
      attribution: source.attribution ?? null,
      url: source.url ?? null,
      permittedUses: source.permitted_uses,
      verifiedOn: source.verified_on ?? null,
    })),
    items: [],
    slugHistory: [],
    forms: [],
    senses: [],
    linkers: [],
    mistakes: [],
    collocations: [],
    prepositionPatterns: [],
    examples: [],
    frames: [],
    relations: [],
    intents: [],
    intentTriggers: [],
    intentEntries: [],
    writingPrompts: [],
    writingModelAnswers: [],
    speakingQuestions: [],
    speakingModelAnswers: [],
    readingPassages: [],
    readingTests: [],
  };

  for (const item of content.items) {
    rows.items.push({
      id: item.id,
      slug: item.slug ?? item.id,
      kind: item.kind,
      headword: item.headword,
      normalized: normaliseTerm(item.headword),
      status: item.status,
      replacedBy: item.replaced_by ?? null,
      regionalNote: item.regional_note ?? null,
      sourceId: item.source,
      informedBy: item.informed_by ?? [],
      authoredBy: item.review.author,
      reviewedBy: item.review.reviewer ?? null,
      reviewedOn: item.review.on ?? null,
      reviewLevel: item.review.level ?? null,
    });
    for (const slug of item.previous_slugs ?? []) rows.slugHistory.push({ slug, itemId: item.id });

    const defaultForm =
      item.forms.find((form) => form.default) ?? item.forms.find((form) => form.type === "lemma");
    for (const form of item.forms) {
      rows.forms.push({
        itemId: item.id,
        form: form.form,
        normalized: normaliseTerm(form.form),
        formType: form.type,
        region: form.region ?? null,
        isDefault: form === defaultForm,
      });
    }

    item.senses.forEach((sense, position) => buildSense(rows, item, sense, position));
  }

  for (const intent of content.intents) {
    rows.intents.push({
      id: intent.id,
      label: intent.label,
      description: intent.description ?? null,
      function: intent.function ?? null,
    });
    for (const trigger of intent.triggers) {
      rows.intentTriggers.push({
        intentId: intent.id,
        phrase: trigger,
        normalized: normaliseTerm(trigger),
      });
    }
    let position = 0;
    for (const group of intent.groups) {
      for (const entry of group.entries) {
        rows.intentEntries.push({
          intentId: intent.id,
          senseId: entry.sense,
          groupLabel: group.label,
          position: position++,
          fitNote: entry.fit,
        });
      }
    }
  }

  // Whether Practice can offer each sense, from the same material and exercises it uses.
  const offerable = new Set(
    practiceMaterialFromContent(rows)
      .filter((material) => generateExercises(material).length > 0)
      .map((material) => material.senseId),
  );
  for (const sense of rows.senses) sense.hasExercise = offerable.has(sense.id);

  buildWriting(rows, content);
  buildSpeaking(rows, content);
  buildReading(rows, content);
  return rows;
}

/** Provenance columns, shared by every content table. */
function provenance(file: {
  status: "draft" | "published" | "retired";
  replaced_by?: string;
  source: string;
  review: { author: string; reviewer?: string; on?: string; level?: ReviewLevel };
}) {
  return {
    status: file.status,
    replacedBy: file.replaced_by ?? null,
    sourceId: file.source,
    authoredBy: file.review.author,
    reviewedBy: file.review.reviewer ?? null,
    reviewedOn: file.review.on ?? null,
    reviewLevel: file.review.level ?? null,
  };
}

/**
 * Writing prompts and model answers, in their validated ID order. Every key is written, with null
 * for an absent value, so all rows of a table have the same columns (the upsert takes its column
 * list from the first row).
 */
function buildWriting(rows: ContentRows, content: ValidatedContent) {
  for (const prompt of content.writingPrompts) {
    rows.writingPrompts.push({
      id: prompt.id,
      taskType: prompt.task_type,
      essayType: prompt.task_type === "task_2" ? prompt.essay_type : null,
      title: prompt.title,
      prompt: prompt.prompt,
      instructions: prompt.instructions,
      topic: prompt.topic,
      difficulty: prompt.difficulty,
      minimumWords: prompt.minimum_words,
      suggestedMinutes: prompt.suggested_minutes,
      // The validated visual, defaults filled in, so readers needn't apply them again.
      visual: prompt.task_type === "task_1" ? prompt.visual : null,
      ...provenance(prompt),
    });
  }
  for (const answer of content.writingModelAnswers) {
    rows.writingModelAnswers.push({
      id: answer.id,
      promptId: answer.prompt,
      // Paragraphs joined by blank lines; the viewer splits them again to place annotations.
      content: answer.paragraphs.join("\n\n"),
      intro: answer.intro ?? null,
      annotations: answer.annotations,
      // numeric(2,1): Postgres returns "8.0", so storing the same text keeps re-imports no-ops.
      editorialBandLabel:
        answer.estimated_band === undefined ? null : answer.estimated_band.toFixed(1),
      ...provenance(answer),
    });
  }
}

function buildSense(rows: ContentRows, item: ItemFile, sense: SenseFile, position: number) {
  const id = senseId(item, sense);
  const child = (local: string) => childId(id, local);

  rows.senses.push({
    id,
    itemId: item.id,
    position,
    status: sense.retired ? "retired" : "published",
    replacedBy: sense.replaced_by ?? null,
    label: sense.label ?? null,
    definition: sense.definition,
    partOfSpeech: sense.pos,
    cefr: sense.cefr,
    registers: sense.registers,
    skills: sense.skills,
    ieltsRelevance: sense.ielts.relevance,
    ieltsTasks: sense.ielts.tasks,
    strength: sense.strength ?? null,
    functions: sense.functions ?? [],
    topics: sense.topics ?? [],
    bestWhen: sense.best_when,
    avoidWhen: sense.avoid_when ?? null,
    skillNote: sense.skill_note ?? null,
    standaloneReason: sense.standalone ?? null,
  });

  if (sense.linker) {
    rows.linkers.push({
      senseId: id,
      connects: sense.linker.connects,
      positions: sense.linker.positions,
      punctuation: sense.linker.punctuation,
    });
  }

  sense.mistakes.forEach((mistake, index) =>
    rows.mistakes.push({
      id: child(mistake.id),
      senseId: id,
      wrong: mistake.wrong,
      wrongNormalized: normaliseTerm(mistake.wrong),
      right: mistake.right,
      explanation: mistake.explanation,
      type: mistake.type,
      checkPatterns: mistake.check ?? null,
      position: index,
    }),
  );

  sense.collocations.forEach((collocation, index) =>
    rows.collocations.push({
      id: child(collocation.id),
      senseId: id,
      phrase: collocation.phrase,
      normalized: normaliseTerm(collocation.phrase),
      pattern: collocation.pattern ?? null,
      note: collocation.note ?? null,
      registers: collocation.registers ?? null,
      skills: collocation.skills ?? null,
      itemId: collocation.item ?? null,
      position: index,
    }),
  );

  sense.preposition_patterns.forEach((pattern, index) =>
    rows.prepositionPatterns.push({
      id: child(pattern.id),
      senseId: id,
      base: pattern.base,
      baseNormalized: normaliseTerm(pattern.base),
      preposition: pattern.preposition,
      pattern: pattern.pattern,
      complement: pattern.complement,
      note: pattern.note ?? null,
      mistakeId: pattern.mistake ? child(pattern.mistake) : null,
      position: index,
    }),
  );

  sense.examples.forEach((example, index) =>
    rows.examples.push({
      id: child(example.id),
      senseId: id,
      text: example.text,
      highlights: highlightSpans(
        example.text,
        Array.isArray(example.highlight) ? example.highlight : [example.highlight],
      ),
      skill: example.skill,
      ieltsTask: example.task ?? null,
      collocationId: example.collocation ? child(example.collocation) : null,
      prepositionPatternId: example.pattern ? child(example.pattern) : null,
      position: index,
      sourceId: example.source ?? item.source,
      practiceAccept: example.practice?.accept ?? [],
      practiceAcceptPreposition: example.practice?.accept_preposition ?? [],
      practiceExclude: example.practice?.exclude ?? [],
      practiceOrder: example.practice?.order ?? null,
    }),
  );

  sense.frames.forEach((frame, index) =>
    rows.frames.push({
      id: child(frame.id),
      senseId: id,
      parts: frame.parts.map(storedPart),
      display: frameDisplay(frame.parts),
      headNormalized: frameHead(frame.parts),
      position: index,
    }),
  );

  for (const relation of sense.relations) {
    const shared = {
      note: relation.note ?? null,
      contextNote: relation.context ?? null,
      weight: relation.weight,
      sourceId: item.source,
    };
    rows.relations.push({
      ...shared,
      fromSenseId: id,
      toSenseId: relation.to,
      type: relation.type,
      isInverse: false,
    });
    rows.relations.push({
      ...shared,
      fromSenseId: relation.to,
      toSenseId: id,
      type: INVERSE_RELATION[relation.type] as RelationType,
      isInverse: true,
    });
  }
}

/**
 * Speaking questions, in their validated ID order: the part prefix puts every Part 2 card before
 * the Part 3 questions that follow it, so a card and a question linked to it can arrive in the
 * same import. Parts 1 and 3 have no preparation time and store 0 (DECISIONS P8.4).
 */
function buildSpeaking(rows: ContentRows, content: ValidatedContent) {
  for (const question of content.speakingQuestions) {
    rows.speakingQuestions.push({
      id: question.id,
      part: question.part,
      topic: question.topic,
      difficulty: question.difficulty,
      question: question.question,
      cueCardPoints: question.part === "part_2" ? question.cue_card_points : null,
      relatedQuestionId: question.part === "part_3" ? question.related_question : null,
      followUpQuestions: question.follow_ups,
      preparationSeconds: question.part === "part_2" ? question.preparation_seconds : 0,
      speakingSeconds: question.speaking_seconds,
      ...provenance(question),
    });
  }
  for (const answer of content.speakingModelAnswers) {
    rows.speakingModelAnswers.push({
      id: answer.id,
      questionId: answer.question,
      content: answer.paragraphs.join("\n\n"),
      intro: answer.intro ?? null,
      annotations: answer.annotations,
      ...provenance(answer),
    });
  }
}

/**
 * Reading passages, in their validated ID order. The questions are stored whole, answers included;
 * the references stay in the file, because they are for the review.
 */
function buildReading(rows: ContentRows, content: ValidatedContent) {
  for (const passage of content.readingPassages) {
    rows.readingPassages.push({
      id: passage.id,
      title: passage.title,
      summary: passage.summary,
      topic: passage.topic,
      difficulty: passage.difficulty,
      paragraphs: passage.paragraphs,
      questionGroups: passage.groups,
      expressions: passage.expressions ?? [],
      suggestedMinutes: passage.suggested_minutes,
      ...provenance(passage),
    });
  }
  for (const { id, title, status, passages } of content.readingTests) {
    rows.readingTests.push({ id, title, status, passageIds: passages });
  }
}

/** Character ranges of each highlight, found case-insensitively; validation guarantees a match. */
export function highlightSpans(text: string, highlights: string[]): HighlightSpan[] {
  const lower = text.toLowerCase();
  return highlights
    .map((highlight) => {
      const start = lower.indexOf(highlight.toLowerCase());
      return { start, end: start + highlight.length };
    })
    .filter((span) => span.start >= 0)
    .sort((a, b) => a.start - b.start);
}

function storedPart(part: FramePartFile): StoredFramePart {
  return "text" in part
    ? { text: part.text, ...(part.head && { head: true }), ...(part.also && { also: part.also }) }
    : {
        slot: part.slot,
        ...(part.hint && { hint: part.hint }),
        ...(part.fillers && { fillers: part.fillers }),
      };
}

const SLOT_LABELS: Record<SlotType, string> = {
  object: "something",
  noun: "+ noun",
  ing: "+ -ing",
  clause: "+ clause",
  adjective: "+ adjective",
  person: "+ person",
};

/** `invest something in / into + noun`, `There is growing concern that + clause`. */
export function frameDisplay(parts: FramePartFile[]) {
  return parts
    .map((part) =>
      "text" in part ? [part.text, ...(part.also ?? [])].join(" / ") : SLOT_LABELS[part.slot],
    )
    .join(" ");
}

/** The word a frame is found by: its head part, or else its first literal part. */
export function frameHead(parts: FramePartFile[]) {
  const literal = parts.filter((part) => "text" in part);
  const head = literal.find((part) => part.head) ?? literal[0];
  return head ? normaliseTerm(head.text) : "";
}

/** A fingerprint of the content and the importer version: equal checksums mean nothing to do. */
export function contentChecksum(content: ValidatedContent) {
  return createHash("sha256")
    .update(JSON.stringify({ version: IMPORTER_VERSION, content }))
    .digest("hex");
}
