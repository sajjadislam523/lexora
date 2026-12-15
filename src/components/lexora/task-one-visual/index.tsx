import { TASK_ONE_VISUAL_LABEL } from "@/writing/labels";
import type { BarChartData, LineChartData } from "@/writing/schema/content";

import { DataTable } from "./data-table";
import { SeriesChart } from "./series-chart";
import { formatNumber, seriesTable } from "./series-layout";
import { VisualFigure } from "./visual-figure";

/**
 * An IELTS Academic Writing Task 1 visual, drawn from a prompt's data (DESIGN.md §9.16). Line and
 * bar charts for now; P9.3c adds pie charts, tables and processes, and widens the type.
 */
export function TaskOneVisual({
  visual,
  className,
}: {
  visual: LineChartData | BarChartData;
  className?: string;
}) {
  return (
    <VisualFigure
      title={visual.title}
      summary={visual.text_alternative}
      table={<DataTable data={seriesTable(visual)} format={formatNumber} />}
      className={className}
    >
      <SeriesChart chart={visual} name={`${TASK_ONE_VISUAL_LABEL[visual.kind]}: ${visual.title}`} />
    </VisualFigure>
  );
}
