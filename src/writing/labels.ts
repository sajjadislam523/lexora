/**
 * What learners see for the Writing Lab's closed values. The one place these names live: the
 * prompt libraries and the Task 1 visual both read them. Client-safe.
 */
import type { TaskOneVisualKind } from "./schema/vocabulary";

export const TASK_ONE_VISUAL_LABEL: Record<TaskOneVisualKind, string> = {
  line: "Line graph",
  bar: "Bar chart",
  pie: "Pie chart",
  table: "Table",
  process: "Process diagram",
};
