/**
 * The closed value sets and limits of the Writing content model (content/README.md → Writing
 * prompts, Writing model answers) and of learners' attempts. Pure constants, like
 * src/language/schema/vocabulary.ts: the content schemas and the database enums
 * (src/server/db/schema/writing.ts) share them, so the lists can't drift.
 */

export const WRITING_TASK_TYPES = ["task_1", "task_2"] as const;
export type WritingTaskType = (typeof WRITING_TASK_TYPES)[number];

/** What a Task 2 question asks for. */
export const ESSAY_TYPES = [
  "opinion",
  "discussion",
  "benefits_drawbacks",
  "problems_solutions",
  "two_part",
] as const;
export type EssayType = (typeof ESSAY_TYPES)[number];

/** Each essay type's standard instruction, word for word on every prompt of that type. */
export const ESSAY_TYPE_INSTRUCTIONS = {
  opinion:
    "State your position clearly in the introduction and keep to it throughout. Develop two or three main reasons in separate paragraphs, support each one with an explanation or example, and end by summing up your view.",
  discussion:
    "Explain each position fairly in its own paragraph, including why people hold it. Make your own view clear in the introduction and conclusion, and show why you find one position more convincing than the other.",
  benefits_drawbacks:
    "Cover both the benefits and the drawbacks, explaining each main point with a reason or example. Then weigh them against each other and state clearly which side you think is stronger, and why.",
  problems_solutions:
    "Answer each part of the question in its own paragraph. Explain why each cause or problem matters instead of only listing it, and make every solution practical and clearly linked to a problem you have described.",
  two_part:
    "Answer both questions directly, giving each its own paragraph. Support each answer with reasons and an example, and make sure your introduction and conclusion cover both answers.",
} as const satisfies Record<EssayType, string>;

export const WRITING_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type WritingDifficulty = (typeof WRITING_DIFFICULTIES)[number];

/** Academic Task 1 visuals. */
export const TASK_ONE_VISUAL_KINDS = ["line", "bar", "pie", "table", "process", "map"] as const;
export type TaskOneVisualKind = (typeof TASK_ONE_VISUAL_KINDS)[number];

/** What a feature on a map is, which decides how it is drawn; its label says the rest. */
export const MAP_FEATURE_KINDS = ["building", "green", "water", "road", "open"] as const;
export type MapFeatureKind = (typeof MAP_FEATURE_KINDS)[number];

/** Where a label sits along its feature's longer side: a road's can keep clear of a crossing. */
export const MAP_LABEL_POSITIONS = ["start", "middle", "end"] as const;
export type MapLabelPosition = (typeof MAP_LABEL_POSITIONS)[number];

/** A map's size in units. Features sit on half units, with `y` counted from the north edge. */
export const MAP_GRID = { width: 16, height: 12 } as const;

/** Bars are grouped by category, never stacked. */
export const BAR_ORIENTATIONS = ["vertical", "horizontal"] as const;
export type BarOrientation = (typeof BAR_ORIENTATIONS)[number];

/** Per task: the ID prefix, and the word minimum and suggested time when a prompt omits them. */
export const WRITING_TASK_DEFAULTS = {
  task_1: { idPrefix: "task-1-", minimumWords: 150, suggestedMinutes: 20 },
  task_2: { idPrefix: "task-2-", minimumWords: 250, suggestedMinutes: 40 },
} as const satisfies Record<
  WritingTaskType,
  { idPrefix: string; minimumWords: number; suggestedMinutes: number }
>;

/** Inclusive `[min, max]` bounds. */
export type Range = readonly [number, number];

export const MINIMUM_WORDS_RANGE: Range = [50, 500];
export const SUGGESTED_MINUTES_RANGE: Range = [5, 90];

/** Length limits: characters for titles and labels, words for prose. */
export const WRITING_LIMITS = {
  titleChars: 100,
  promptWords: 120,
  instructionsWords: 60,
  textAlternativeWords: 120,
  /** Category, column and pie-segment labels: they sit on an axis or in a legend. */
  shortLabelChars: 20,
  /** Series, row and process-stage labels. */
  labelChars: 40,
  stageDescriptionWords: 25,
  /** A table cell that holds text instead of a number ("closed"). */
  textCellChars: 30,
} as const;

/** How many of each part a visual may have, so every visual stays readable at 390px. */
export const VISUAL_COUNTS = {
  lineCategories: [2, 12],
  lineSeries: [1, 6],
  barCategories: [2, 12],
  barSeries: [1, 5],
  pieSegments: [2, 8],
  pieCharts: [1, 4],
  tableColumns: [1, 6],
  tableRows: [2, 10],
  processStages: [3, 12],
  /** One place at two times. */
  maps: [2, 2],
  mapFeatures: [3, 14],
} as const satisfies Record<string, Range>;

/** A pie chart's percentages must sum to 100 within this, to allow rounded figures. */
export const PIE_SUM_TOLERANCE = 0.5;

// ── Model answers ──────────────────────────────────────────────────────────────────────────

/** What an annotation points out in a model answer. */
export const ANNOTATION_KINDS = ["vocabulary", "linking", "grammar", "structure"] as const;
export type AnnotationKind = (typeof ANNOTATION_KINDS)[number];

/** Only these annotate language that has a sense page, so only these may link a sense. */
export const SENSE_ANNOTATION_KINDS = [
  "vocabulary",
  "linking",
] as const satisfies readonly AnnotationKind[];

/**
 * Lexora's editorial estimate of the level an answer shows: never an official IELTS score, and
 * never presented as one. Answers below 6 aren't models.
 */
export const ESTIMATED_BANDS = [6, 6.5, 7, 7.5, 8, 8.5, 9] as const;
export type EstimatedBand = (typeof ESTIMATED_BANDS)[number];

/** Length limits, in words. */
export const MODEL_ANSWER_LIMITS = {
  introWords: 60,
  paragraphWords: 160,
  phraseWords: 12,
  noteWords: 40,
  /** How far an answer may run over its prompt's `minimum_words`. */
  wordsOverMinimum: 100,
} as const;

export const MODEL_ANSWER_COUNTS = {
  paragraphs: [3, 6],
  annotations: [3, 12],
} as const satisfies Record<string, Range>;

// ── Attempts and assessments ───────────────────────────────────────────────────────────────

/** An attempt is a draft until the learner completes it; archived hides it from history. */
export const WRITING_ATTEMPT_STATUSES = ["draft", "completed", "archived"] as const;
export type WritingAttemptStatus = (typeof WRITING_ATTEMPT_STATUSES)[number];

/** A self-assessment or tutor rating per criterion: a whole band, no half bands. */
export const ASSESSMENT_SCORE_RANGE: Range = [1, 9];

/**
 * Upper limits on what a learner can store, in characters. The save and assessment endpoints
 * (P9.4, P9.6a, P10.7a) validate with these; the database checks in writing.ts are the backstop
 * and repeat the same numbers.
 *
 * Zod and PostgreSQL count an emoji as one character. A text field's `maxLength` and a string's
 * `length` count it as two, so the browser is never looser than the server.
 */
export const WRITING_ATTEMPT_LIMITS = {
  titleChars: 100,
  draftChars: 20_000,
  notesChars: 2_000,
} as const;
