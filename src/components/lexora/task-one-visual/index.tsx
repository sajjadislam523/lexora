import { TASK_ONE_VISUAL_LABEL } from "@/writing/labels";
import type { TaskOneVisualData } from "@/writing/schema/content";

import { DataTable, FigureTable } from "./data-table";
import { mapTable } from "./map-layout";
import { Maps } from "./maps";
import { PieCharts } from "./pie-charts";
import { pieTable } from "./pie-layout";
import { ProcessDiagram } from "./process-diagram";
import { SeriesChart } from "./series-chart";
import { seriesTable } from "./series-layout";
import { VisualFigure } from "./visual-figure";

/**
 * The drawing for each kind, and the figures of the kinds that are images. A table and a process
 * are already text, so they carry their own.
 */
function draw(visual: TaskOneVisualData): { drawing: React.ReactNode; table?: React.ReactNode } {
  const name = `${TASK_ONE_VISUAL_LABEL[visual.kind]}: ${visual.title}`;
  const tableName = `${TASK_ONE_VISUAL_LABEL.table}: ${visual.title}`;
  switch (visual.kind) {
    case "line":
    case "bar":
      return {
        drawing: <SeriesChart chart={visual} name={name} />,
        table: <DataTable data={seriesTable(visual)} label={tableName} />,
      };
    case "pie":
      return {
        drawing: (
          <PieCharts
            chart={visual}
            name={visual.charts.length > 1 ? `Pie charts: ${visual.title}` : name}
          />
        ),
        table: <DataTable data={pieTable(visual)} label={tableName} />,
      };
    case "table": {
      const { unit, row_header, columns, rows } = visual;
      const data = { caption: unit, rowHeader: row_header, columns, rows };
      return { drawing: <FigureTable data={data} label={tableName} /> };
    }
    case "map":
      return {
        drawing: <Maps data={visual} name={name} />,
        table: <DataTable data={mapTable(visual)} label={tableName} />,
      };
    case "process":
      return { drawing: <ProcessDiagram process={visual} /> };
  }
}

/** An IELTS Academic Writing Task 1 visual, drawn from a prompt's data (DESIGN.md §9.16). */
export function TaskOneVisual({
  visual,
  className,
}: {
  visual: TaskOneVisualData;
  className?: string;
}) {
  const { drawing, table } = draw(visual);
  return (
    <VisualFigure
      title={visual.title}
      summary={visual.text_alternative}
      table={table}
      className={className}
    >
      {drawing}
    </VisualFigure>
  );
}
