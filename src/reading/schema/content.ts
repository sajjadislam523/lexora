/**
 * The Reading passage format: the shape of each `content/reading/*.yaml` file (see
 * content/README.md → Reading passages). Zod checks one file at a time, including that every
 * question's evidence is in the passage. Rules that span files (sources, replacements, titles)
 * live in the validator, src/server/content/validate.ts.
 *
 * Objects are strict, so a misspelt field, or a field of another question type, is an error.
 */
import { z } from "zod";

import {
  checkUnique,
  counted,
  isoDate,
  key,
  prose,
  reviewSchema,
  senseRef,
  shortText,
  text,
  wholeNumber,
} from "@/language/schema/content";
import { CONTENT_STATUSES, TOPICS } from "@/language/schema/vocabulary";

import {
  ANSWER_MAX_CHARS,
  ANSWER_WORDS_RANGE,
  DEFAULT_SUGGESTED_MINUTES,
  GAP,
  GROUP_QUESTIONS,
  HEADING_IDS,
  HEADINGS,
  OPTION_IDS,
  PARAGRAPH_IDS,
  PASSAGE_EXPRESSIONS,
  PASSAGE_ID_PREFIX,
  PASSAGE_PARAGRAPHS,
  PASSAGE_QUESTIONS,
  PASSAGE_WORDS,
  QUESTION_GROUPS,
  READING_DIFFICULTIES,
  READING_LIMITS,
  SPARE_HEADINGS,
  SUGGESTED_MINUTES_RANGE,
  TEST_ID_PREFIX,
  TEST_PASSAGES,
  TRUTH_VALUES,
  VIEW_VALUES,
  type ParagraphId,
} from "./vocabulary";

/** What every question has besides its wording and its answer. */
const explained = {
  /** Unique within the passage and permanent: attempts store answers under it. */
  id: key,
  /** Why the answer is right, shown only after checking. */
  reason: prose(READING_LIMITS.reasonWords),
  /**
   * The words of the passage that show it, quoted exactly and found there once. For Not Given, the
   * nearest part of the passage.
   */
  evidence: prose(READING_LIMITS.evidenceWords),
};

const truthGroup = z.strictObject({
  type: z.literal("true_false_not_given"),
  questions: counted(
    z.strictObject({
      ...explained,
      statement: prose(READING_LIMITS.questionWords),
      answer: z.enum(TRUTH_VALUES),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

const choiceGroup = z.strictObject({
  type: z.literal("multiple_choice"),
  questions: counted(
    z.strictObject({
      ...explained,
      question: prose(READING_LIMITS.questionWords),
      /** Always four, shown as A to D in this order. */
      options: z.strictObject({
        a: prose(READING_LIMITS.optionWords),
        b: prose(READING_LIMITS.optionWords),
        c: prose(READING_LIMITS.optionWords),
        d: prose(READING_LIMITS.optionWords),
      }),
      answer: z.enum(OPTION_IDS),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

const completionGroup = z.strictObject({
  type: z.literal("sentence_completion"),
  /** The longest answer allowed, in words. The page's instruction is written from it. */
  max_words: wholeNumber(ANSWER_WORDS_RANGE),
  questions: counted(
    z.strictObject({
      ...explained,
      /** Has exactly one gap, `___`. */
      sentence: prose(READING_LIMITS.questionWords),
      /** Every accepted answer. The first is shown as the right one and is in the evidence. */
      accept: z.array(shortText(ANSWER_MAX_CHARS)).min(1),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

/** Like the truth group, but about the writer's view, so it makes the passage an opinion piece. */
const viewGroup = z.strictObject({
  type: z.literal("yes_no_not_given"),
  questions: counted(
    z.strictObject({
      ...explained,
      statement: prose(READING_LIMITS.questionWords),
      answer: z.enum(VIEW_VALUES),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

const summaryGroup = z.strictObject({
  type: z.literal("summary_completion"),
  /** The longest answer allowed, in words, for every gap. */
  max_words: wholeNumber(ANSWER_WORDS_RANGE),
  /** The summary's own heading: what part of the passage it covers. */
  title: shortText(READING_LIMITS.titleChars),
  /** One paragraph with a gap, `___`, for each question, in the questions' order. */
  text: prose(READING_LIMITS.summaryTextWords),
  questions: counted(
    z.strictObject({
      ...explained,
      /** Every accepted answer. The first is shown as the right one and is in the evidence. */
      accept: z.array(shortText(ANSWER_MAX_CHARS)).min(1),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

const headingsGroup = z.strictObject({
  type: z.literal("matching_headings"),
  /** Numbered i, ii, iii … in this order. An answer is one of these numbers. */
  headings: counted(prose(READING_LIMITS.headingWords), HEADINGS, "headings"),
  questions: counted(
    z.strictObject({
      ...explained,
      /** The paragraph that needs a heading. Its evidence is the sentence with its main idea. */
      paragraph: z.enum(PARAGRAPH_IDS),
      answer: z.enum(HEADING_IDS),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

const informationGroup = z.strictObject({
  type: z.literal("matching_information"),
  questions: counted(
    z.strictObject({
      ...explained,
      statement: prose(READING_LIMITS.questionWords),
      /** The paragraph that says it, where the evidence is. */
      answer: z.enum(PARAGRAPH_IDS),
    }),
    GROUP_QUESTIONS,
    "questions",
  ),
});

export const questionGroupSchema = z.discriminatedUnion("type", [
  truthGroup,
  choiceGroup,
  completionGroup,
  viewGroup,
  summaryGroup,
  headingsGroup,
  informationGroup,
]);
export type QuestionGroup = z.output<typeof questionGroupSchema>;

/** Where the facts of the passage were checked. For the review only: never imported. */
const referenceSchema = z.strictObject({
  title: text,
  url: z.url({ protocol: /^https$/ }),
  checked_on: isoDate,
});

/** A useful expression of the passage, and the published meaning it has there (Phase 32). */
const expressionSchema = z.strictObject({
  /** The words of the passage, quoted exactly and found there once. */
  phrase: shortText(READING_LIMITS.expressionChars),
  /** `item.sense`, checked against the language content by the validator. */
  sense: senseRef,
});

export type PassageExpression = z.output<typeof expressionSchema>;

const words = (value: string) => value.split(/\s+/).filter(Boolean).length;

/** The words of a passage's text. */
export const passageWords = ({ paragraphs }: { paragraphs: readonly string[] }) =>
  paragraphs.reduce((n, paragraph) => n + words(paragraph), 0);

/** Occurrences of `phrase` in the paragraphs, exact case. */
function timesFound(paragraphs: readonly string[], phrase: string) {
  return paragraphs.reduce((n, paragraph) => n + paragraph.split(phrase).length - 1, 0);
}

export const readingPassageSchema = z
  .strictObject({
    /** Permanent: `reading-…`, equal to the file name. */
    id: key,
    title: shortText(READING_LIMITS.titleChars),
    /** One line for the list: what the passage is about, without giving an answer away. */
    summary: prose(READING_LIMITS.summaryWords),
    topic: z.enum(TOPICS),
    difficulty: z.enum(READING_DIFFICULTIES),
    status: z.enum(CONTENT_STATUSES),
    replaced_by: key.optional(),
    /** An editorial entry in `sources.yaml`: passages are original. */
    source: key,
    review: reviewSchema,
    suggested_minutes: wholeNumber(SUGGESTED_MINUTES_RANGE).default(DEFAULT_SUGGESTED_MINUTES),
    references: z.array(referenceSchema).min(1),
    paragraphs: counted(prose(READING_LIMITS.paragraphWords), PASSAGE_PARAGRAPHS, "paragraphs"),
    /** Shown in this order and numbered across the groups, from 1. */
    groups: counted(questionGroupSchema, QUESTION_GROUPS, "question groups"),
    /** Never sent to the browser before checking: a marked phrase could point to an answer. */
    expressions: counted(expressionSchema, PASSAGE_EXPRESSIONS, "expressions").optional(),
  })
  .superRefine((passage, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    if (!passage.id.startsWith(PASSAGE_ID_PREFIX) || passage.id.startsWith(TEST_ID_PREFIX)) {
      issue(["id"], `must start with "${PASSAGE_ID_PREFIX}", and not with "${TEST_ID_PREFIX}"`);
    }
    const length = passageWords(passage);
    if (length < PASSAGE_WORDS[0] || length > PASSAGE_WORDS[1]) {
      issue(["paragraphs"], `has ${length} words; a passage has ${PASSAGE_WORDS.join(" to ")}`);
    }
    const questions = passage.groups.flatMap((group) => group.questions as { id: string }[]);
    if (questions.length < PASSAGE_QUESTIONS[0] || questions.length > PASSAGE_QUESTIONS[1]) {
      issue(
        ["groups"],
        `has ${questions.length} questions; a passage has ${PASSAGE_QUESTIONS.join(" to ")}`,
      );
    }

    const expressions = passage.expressions ?? [];
    checkUnique(
      ctx,
      expressions.map(({ sense }) => sense),
      "sense",
      (i) => ["expressions", i, "sense"],
    );
    for (const [i, { phrase }] of expressions.entries()) {
      const found = timesFound(passage.paragraphs, phrase);
      if (found !== 1) {
        issue(
          ["expressions", i, "phrase"],
          found === 0
            ? "isn't in the passage: quote it exactly, from one paragraph"
            : `is in the passage ${found} times: quote more words`,
        );
      }
    }

    const ids = new Set<string>();
    for (const [g, group] of passage.groups.entries()) {
      for (const [q, question] of group.questions.entries()) {
        const at = (field: string) => ["groups", g, "questions", q, field];
        if (ids.has(question.id)) issue(at("id"), `duplicate question "${question.id}"`);
        ids.add(question.id);

        const found = timesFound(passage.paragraphs, question.evidence);
        if (found !== 1) {
          issue(
            at("evidence"),
            found === 0
              ? "isn't in the passage: quote it exactly, from one paragraph"
              : `is in the passage ${found} times: quote more words`,
          );
        }
      }

      if (group.type === "true_false_not_given" || group.type === "yes_no_not_given") {
        const given = new Set<string>(group.questions.map((question) => question.answer));
        for (const value of group.type === "yes_no_not_given" ? VIEW_VALUES : TRUTH_VALUES) {
          if (!given.has(value)) {
            issue(
              ["groups", g, "questions"],
              `has no "${value}" answer: each is used at least once`,
            );
          }
        }
      }
      if (group.type === "matching_headings" || group.type === "matching_information") {
        for (const [q, question] of group.questions.entries()) {
          const field = "paragraph" in question ? "paragraph" : "answer";
          const letter = "paragraph" in question ? question.paragraph : question.answer;
          const paragraph = passage.paragraphs[PARAGRAPH_IDS.indexOf(letter as ParagraphId)];
          if (paragraph === undefined) {
            issue(["groups", g, "questions", q, field], `the passage has no paragraph "${letter}"`);
          } else if (!paragraph.includes(question.evidence)) {
            issue(["groups", g, "questions", q, "evidence"], `isn't in paragraph "${letter}"`);
          }
        }
      }
      if (group.type === "matching_headings") {
        const at = (field: string) => (i: number) => ["groups", g, "questions", i, field];
        checkUnique(ctx, group.headings, "heading", (i) => ["groups", g, "headings", i]);
        checkUnique(
          ctx,
          group.questions.map(({ paragraph }) => paragraph),
          "paragraph",
          at("paragraph"),
        );
        checkUnique(
          ctx,
          group.questions.map(({ answer }) => answer),
          "answer",
          at("answer"),
        );
        for (const [q, { answer }] of group.questions.entries()) {
          if (HEADING_IDS.indexOf(answer) >= group.headings.length) {
            issue(at("answer")(q), `there is no heading "${answer}"`);
          }
        }
        if (group.headings.length < group.questions.length + SPARE_HEADINGS) {
          issue(
            ["groups", g, "headings"],
            `needs at least ${SPARE_HEADINGS} more headings than questions`,
          );
        }
      }
      if (group.type === "multiple_choice") {
        for (const [q, question] of group.questions.entries()) {
          checkUnique(ctx, Object.values(question.options), "option", (i) => [
            "groups",
            g,
            "questions",
            q,
            "options",
            OPTION_IDS[i]!,
          ]);
        }
      }
      if (group.type === "summary_completion") {
        const gaps = group.text.split(GAP).length - 1;
        if (gaps !== group.questions.length) {
          issue(
            ["groups", g, "text"],
            `has ${gaps} gaps, written ${GAP}, for ${group.questions.length} questions`,
          );
        }
      }
      if (group.type === "sentence_completion" || group.type === "summary_completion") {
        for (const [q, question] of group.questions.entries()) {
          const at = (...rest: (string | number)[]) => ["groups", g, "questions", q, ...rest];
          if (
            group.type === "sentence_completion" &&
            group.questions[q]!.sentence.split(GAP).length !== 2
          ) {
            issue(at("sentence"), `needs exactly one gap, written ${GAP}`);
          }
          checkUnique(ctx, question.accept, "answer", (i) => at("accept", i));
          for (const [i, answer] of question.accept.entries()) {
            if (words(answer) > group.max_words) {
              issue(at("accept", i), `is longer than ${group.max_words} words`);
            }
          }
          if (!question.evidence.toLowerCase().includes(question.accept[0]!.toLowerCase())) {
            issue(at("accept", 0), "isn't in the evidence: the first answer is quoted from it");
          }
        }
      }
    }
  });

export type ReadingPassageFile = z.output<typeof readingPassageSchema>;

/**
 * A full practice: `content/reading/tests/*.yaml` (Phase 35). Only a list: its passages carry the
 * sources and the reviews. What the three make together is checked across files, in the validator.
 */
export const readingTestSchema = z.strictObject({
  /** Permanent: `reading-test-…`, equal to the file name. */
  id: key.refine((id) => id.startsWith(TEST_ID_PREFIX), `must start with "${TEST_ID_PREFIX}"`),
  title: shortText(READING_LIMITS.titleChars),
  status: z.enum(CONTENT_STATUSES),
  /** In the order of the test, from the easiest. */
  passages: z.array(key).length(TEST_PASSAGES),
});

export type ReadingTestFile = z.output<typeof readingTestSchema>;
