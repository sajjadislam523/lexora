/**
 * The Writing prompt format: the shape of each `content/writing/prompts/*.yaml` file (see
 * content/README.md → Writing prompts). Zod checks one file at a time, including the rules inside
 * a Task 1 visual (one value per category, pie charts summing to 100, …). Rules that span files
 * (unique IDs and titles, sources, replacements) live in the validator,
 * src/server/content/validate.ts.
 *
 * Objects are strict, so a misspelt field is an error instead of being silently ignored.
 */
import { z } from "zod";

import { key, reviewSchema, text } from "@/language/schema/content";
import { CONTENT_STATUSES, TOPICS } from "@/language/schema/vocabulary";

import {
  BAR_ORIENTATIONS,
  MINIMUM_WORDS_RANGE,
  PIE_SUM_TOLERANCE,
  SUGGESTED_MINUTES_RANGE,
  VISUAL_COUNTS,
  WRITING_DIFFICULTIES,
  WRITING_LIMITS,
  WRITING_TASK_DEFAULTS,
  type Range,
  type WritingTaskType,
} from "./vocabulary";

/** Words in a piece of prose, as a learner would count them. */
export function countWords(value: string) {
  return value.split(/\s+/).filter(Boolean).length;
}

const prose = (maxWords: number) =>
  text.refine((value) => countWords(value) <= maxWords, `must be at most ${maxWords} words`);

const shortText = (maxChars: number) =>
  text.max(maxChars, `must be at most ${maxChars} characters`);

/** A label that may be written as a bare number in YAML (`2010`); always read as a string. */
const label = (maxChars: number) => z.union([shortText(maxChars), z.number().transform(String)]);

const counted = <T extends z.ZodType>(schema: T, [min, max]: Range, noun: string) =>
  z
    .array(schema)
    .min(min, `needs at least ${min} ${noun}`)
    .max(max, `must have at most ${max} ${noun}`);

const wholeNumber = ([min, max]: Range) =>
  z
    .number()
    .int("must be a whole number")
    .min(min, `must be between ${min} and ${max}`)
    .max(max, `must be between ${min} and ${max}`);

type Path = (string | number)[];

/** Reports every value that repeats an earlier one, compared case-insensitively. */
function checkUnique(
  ctx: z.core.$RefinementCtx,
  values: string[],
  noun: string,
  pathOf: (index: number) => Path,
) {
  const seen = new Set<string>();
  for (const [index, value] of values.entries()) {
    const normalised = value.trim().toLowerCase();
    if (seen.has(normalised)) {
      ctx.addIssue({
        code: "custom",
        path: pathOf(index),
        message: `duplicate ${noun} "${value}"`,
      });
    }
    seen.add(normalised);
  }
}

// ── Task 1 visuals ─────────────────────────────────────────────────────────────────────────

const visualBase = {
  /** The visual's own title, shown above it ("Share of commuters by mode, 2000–2020"). */
  title: shortText(WRITING_LIMITS.titleChars),
  /**
   * A prose summary of what the visual shows, for screen-reader users and as the figure's
   * description. The full data is also rendered as a table from the same structure (P9.3a).
   */
  text_alternative: prose(WRITING_LIMITS.textAlternativeWords),
};

const categoryAxis = (counts: Range) =>
  z.strictObject({
    label: shortText(WRITING_LIMITS.labelChars),
    categories: counted(label(WRITING_LIMITS.shortLabelChars), counts, "categories"),
  });

const valueAxis = z.strictObject({
  label: shortText(WRITING_LIMITS.labelChars),
  /** What the values measure: `%`, `millions of tonnes`. */
  unit: shortText(WRITING_LIMITS.labelChars),
  /** Optional bounds for the axis; every value must lie within them. */
  min: z.number().optional(),
  max: z.number().optional(),
});

const seriesSchema = z.strictObject({
  id: key,
  label: label(WRITING_LIMITS.labelChars),
  /** One value per category, in category order. */
  values: z.array(z.number()),
});

type SeriesChart = {
  category_axis: { categories: string[] };
  value_axis: { min?: number; max?: number };
  series: { id: string; label: string; values: number[] }[];
};

/** Line and bar charts: one value per category in every series, within the axis bounds. */
function checkSeriesChart(chart: SeriesChart, ctx: z.core.$RefinementCtx) {
  const { categories } = chart.category_axis;
  const { min, max } = chart.value_axis;
  checkUnique(ctx, categories, "category", (i) => ["category_axis", "categories", i]);
  checkUnique(
    ctx,
    chart.series.map((s) => s.id),
    "series id",
    (i) => ["series", i, "id"],
  );
  checkUnique(
    ctx,
    chart.series.map((s) => s.label),
    "series label",
    (i) => ["series", i, "label"],
  );
  if (min !== undefined && max !== undefined && min >= max) {
    ctx.addIssue({ code: "custom", path: ["value_axis", "max"], message: "must be above min" });
  }
  for (const [s, series] of chart.series.entries()) {
    if (series.values.length !== categories.length) {
      ctx.addIssue({
        code: "custom",
        path: ["series", s, "values"],
        message: `has ${series.values.length} values; the category axis has ${categories.length} categories`,
      });
      continue;
    }
    for (const [v, value] of series.values.entries()) {
      if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
        ctx.addIssue({
          code: "custom",
          path: ["series", s, "values", v],
          message: `${value} is outside the value axis (${min ?? "…"} to ${max ?? "…"})`,
        });
      }
    }
  }
}

const lineChartSchema = z
  .strictObject({
    kind: z.literal("line"),
    ...visualBase,
    category_axis: categoryAxis(VISUAL_COUNTS.lineCategories),
    value_axis: valueAxis,
    series: counted(seriesSchema, VISUAL_COUNTS.lineSeries, "series"),
  })
  .superRefine(checkSeriesChart);

const barChartSchema = z
  .strictObject({
    kind: z.literal("bar"),
    ...visualBase,
    orientation: z.enum(BAR_ORIENTATIONS).default("vertical"),
    category_axis: categoryAxis(VISUAL_COUNTS.barCategories),
    value_axis: valueAxis,
    series: counted(seriesSchema, VISUAL_COUNTS.barSeries, "series"),
  })
  .superRefine(checkSeriesChart);

const pieChartSchema = z
  .strictObject({
    kind: z.literal("pie"),
    ...visualBase,
    /** Shared by every chart, in drawing order. */
    segments: counted(
      z.strictObject({ id: key, label: label(WRITING_LIMITS.shortLabelChars) }),
      VISUAL_COUNTS.pieSegments,
      "segments",
    ),
    /** One pie per chart (`2000`, `2020`): percentages, one per segment. */
    charts: counted(
      z.strictObject({
        label: label(WRITING_LIMITS.shortLabelChars),
        values: z.array(z.number().min(0, "must not be negative")),
      }),
      VISUAL_COUNTS.pieCharts,
      "charts",
    ),
  })
  .superRefine((chart, ctx) => {
    checkUnique(
      ctx,
      chart.segments.map((s) => s.id),
      "segment id",
      (i) => ["segments", i, "id"],
    );
    checkUnique(
      ctx,
      chart.segments.map((s) => s.label),
      "segment label",
      (i) => ["segments", i, "label"],
    );
    checkUnique(
      ctx,
      chart.charts.map((c) => c.label),
      "chart label",
      (i) => ["charts", i, "label"],
    );
    for (const [c, pie] of chart.charts.entries()) {
      if (pie.values.length !== chart.segments.length) {
        ctx.addIssue({
          code: "custom",
          path: ["charts", c, "values"],
          message: `has ${pie.values.length} values; there are ${chart.segments.length} segments`,
        });
        continue;
      }
      const sum = pie.values.reduce((total, value) => total + value, 0);
      if (Math.abs(sum - 100) > PIE_SUM_TOLERANCE) {
        ctx.addIssue({
          code: "custom",
          path: ["charts", c, "values"],
          message: `percentages sum to ${Number(sum.toFixed(2))}, not 100`,
        });
      }
    }
  });

const tableChartSchema = z
  .strictObject({
    kind: z.literal("table"),
    ...visualBase,
    /** What the numeric cells measure (`thousands of visitors`). */
    unit: shortText(WRITING_LIMITS.labelChars).optional(),
    /** The heading of the row-label column (`Museum`). */
    row_header: shortText(WRITING_LIMITS.labelChars),
    columns: counted(label(WRITING_LIMITS.shortLabelChars), VISUAL_COUNTS.tableColumns, "columns"),
    rows: counted(
      z.strictObject({
        label: label(WRITING_LIMITS.labelChars),
        /** One cell per column: a number, or short text such as `closed`. */
        values: z.array(z.union([z.number(), shortText(WRITING_LIMITS.textCellChars)])),
      }),
      VISUAL_COUNTS.tableRows,
      "rows",
    ),
  })
  .superRefine((table, ctx) => {
    checkUnique(ctx, table.columns, "column", (i) => ["columns", i]);
    checkUnique(
      ctx,
      table.rows.map((r) => r.label),
      "row label",
      (i) => ["rows", i, "label"],
    );
    for (const [r, row] of table.rows.entries()) {
      if (row.values.length !== table.columns.length) {
        ctx.addIssue({
          code: "custom",
          path: ["rows", r, "values"],
          message: `has ${row.values.length} cells; the table has ${table.columns.length} columns`,
        });
      }
    }
  });

const processSchema = z
  .strictObject({
    kind: z.literal("process"),
    ...visualBase,
    /** True when the last stage leads back to the first (a recycling loop). */
    cycle: z.boolean().default(false),
    stages: counted(
      z.strictObject({
        id: key,
        label: shortText(WRITING_LIMITS.labelChars),
        description: prose(WRITING_LIMITS.stageDescriptionWords).optional(),
      }),
      VISUAL_COUNTS.processStages,
      "stages",
    ),
  })
  .superRefine((process, ctx) => {
    checkUnique(
      ctx,
      process.stages.map((s) => s.id),
      "stage id",
      (i) => ["stages", i, "id"],
    );
  });

export const taskOneVisualSchema = z.discriminatedUnion("kind", [
  lineChartSchema,
  barChartSchema,
  pieChartSchema,
  tableChartSchema,
  processSchema,
]);

// ── Prompts ────────────────────────────────────────────────────────────────────────────────

function promptFields<T extends WritingTaskType>(task: T) {
  const defaults = WRITING_TASK_DEFAULTS[task];
  return {
    task_type: z.literal(task),
    /** Permanent: `task-1-…` or `task-2-…`, equal to the file name. */
    id: key,
    title: shortText(WRITING_LIMITS.titleChars),
    topic: z.enum(TOPICS),
    difficulty: z.enum(WRITING_DIFFICULTIES),
    status: z.enum(CONTENT_STATUSES),
    /** For retired prompts: the published prompt of the same task that replaces it. */
    replaced_by: key.optional(),
    /** An editorial entry in `sources.yaml`: prompts are original. */
    source: key,
    review: reviewSchema,
    /** The task as the learner reads it. */
    prompt: prose(WRITING_LIMITS.promptWords),
    /** How to answer it ("Describe the most important trends and differences in the data…"). */
    instructions: prose(WRITING_LIMITS.instructionsWords),
    minimum_words: wholeNumber(MINIMUM_WORDS_RANGE).default(defaults.minimumWords),
    suggested_minutes: wholeNumber(SUGGESTED_MINUTES_RANGE).default(defaults.suggestedMinutes),
  };
}

function checkIdPrefix(task: WritingTaskType, taskName: string) {
  const prefix = WRITING_TASK_DEFAULTS[task].idPrefix;
  return (prompt: { id: string }, ctx: z.core.$RefinementCtx) => {
    if (!prompt.id.startsWith(prefix)) {
      ctx.addIssue({
        code: "custom",
        path: ["id"],
        message: `must start with "${prefix}" for a ${taskName} prompt`,
      });
    }
  };
}

const taskOnePromptSchema = z
  .strictObject({ ...promptFields("task_1"), visual: taskOneVisualSchema })
  .superRefine(checkIdPrefix("task_1", "Task 1"));

const taskTwoPromptSchema = z
  .strictObject(promptFields("task_2"))
  .superRefine(checkIdPrefix("task_2", "Task 2"));

export const writingPromptSchema = z.discriminatedUnion("task_type", [
  taskOnePromptSchema,
  taskTwoPromptSchema,
]);

export type WritingPromptFile = z.output<typeof writingPromptSchema>;
export type TaskOnePromptFile = Extract<WritingPromptFile, { task_type: "task_1" }>;
export type TaskTwoPromptFile = Extract<WritingPromptFile, { task_type: "task_2" }>;
export type TaskOneVisualData = TaskOnePromptFile["visual"];
export type LineChartData = Extract<TaskOneVisualData, { kind: "line" }>;
export type BarChartData = Extract<TaskOneVisualData, { kind: "bar" }>;
export type PieChartData = Extract<TaskOneVisualData, { kind: "pie" }>;
export type TableData = Extract<TaskOneVisualData, { kind: "table" }>;
export type ProcessData = Extract<TaskOneVisualData, { kind: "process" }>;
