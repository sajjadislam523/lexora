/**
 * What learners see for the Writing Lab's closed values. The one place these names live: the
 * prompt libraries, prompt pages and the Task 1 visual read them. Client-safe.
 */
import type { EssayType, TaskOneVisualKind } from "./schema/vocabulary";

export const TASK_ONE_VISUAL_LABEL: Record<TaskOneVisualKind, string> = {
  line: "Line graph",
  bar: "Bar chart",
  pie: "Pie chart",
  table: "Table",
  process: "Process diagram",
  map: "Maps",
};

export const ESSAY_TYPE_LABEL: Record<EssayType, string> = {
  opinion: "Opinion",
  discussion: "Discussion",
  benefits_drawbacks: "Benefits and drawbacks",
  problems_solutions: "Problems and solutions",
  two_part: "Two-part question",
};
