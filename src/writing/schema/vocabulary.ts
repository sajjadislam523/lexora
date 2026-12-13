/**
 * The closed value sets and limits of the Writing content model (content/README.md → Writing
 * prompts). Pure constants, like src/language/schema/vocabulary.ts: the content schema uses them
 * now, and the database enums will share them from P8.9a, so the lists can't drift.
 */

export const WRITING_TASK_TYPES = ["task_1", "task_2"] as const;
export type WritingTaskType = (typeof WRITING_TASK_TYPES)[number];

export const WRITING_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type WritingDifficulty = (typeof WRITING_DIFFICULTIES)[number];

/** Academic Task 1 visuals in the MVP. Maps need their own renderer and come later. */
export const TASK_ONE_VISUAL_KINDS = ["line", "bar", "pie", "table", "process"] as const;
export type TaskOneVisualKind = (typeof TASK_ONE_VISUAL_KINDS)[number];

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
} as const satisfies Record<string, Range>;

/** A pie chart's percentages must sum to 100 within this, to allow rounded figures. */
export const PIE_SUM_TOLERANCE = 0.5;
