import type { TrendPoint } from "@/learning/trend";

import { DataTable } from "./task-one-visual/data-table";

const week = (weeksAgo: number) =>
  weeksAgo === 0 ? "Last 7 days" : weeksAgo === 1 ? "1 week ago" : `${weeksAgo} weeks ago`;
const right = (point: TrendPoint) => `${point.correct} of ${point.answers} right`;

/**
 * Progress's one trend (P12.6): the share of review answers that were right, week by week, oldest
 * first. An SVG without a `viewBox`, placed in percentages, so its strokes keep their size at every
 * width (as the Task 1 charts). The caption says it in words, and the table has every number.
 */
export function RecallTrend({ points }: { points: TrendPoint[] }) {
  const first = points[0]!;
  const last = points.at(-1)!;
  const span = first.weeksAgo - last.weeksAgo;
  // 2% and 8% of room for the markers at the edges.
  const placed = points.map((point) => ({
    point,
    x: `${2 + (96 * (first.weeksAgo - point.weeksAgo)) / span}%`,
    y: `${8 + 84 * (1 - point.correct / point.answers)}%`,
  }));
  return (
    <figure className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
      <figcaption className="space-y-1">
        <p className="type-label text-foreground">Right answers in your reviews</p>
        <p className="type-caption text-muted-foreground">
          {week(first.weeksAgo)}: {right(first)}. {week(last.weeksAgo)}: {right(last)}. Weeks with
          fewer than 5 answers are left out.
        </p>
      </figcaption>
      <div aria-hidden className="space-y-1">
        <p className="type-micro text-muted-foreground">All right</p>
        <svg width="100%" height="96" className="block overflow-visible">
          {["8%", "92%"].map((y) => (
            <line key={y} x1="0" x2="100%" y1={y} y2={y} className="stroke-border" />
          ))}
          {placed.slice(1).map(({ point, x, y }, i) => (
            <line
              key={point.weeksAgo}
              x1={placed[i]!.x}
              y1={placed[i]!.y}
              x2={x}
              y2={y}
              strokeWidth={2}
              className="stroke-ink"
            />
          ))}
          {placed.map(({ point, x, y }) => (
            <circle key={point.weeksAgo} cx={x} cy={y} r={4} className="fill-ink" />
          ))}
        </svg>
        <div className="flex justify-between gap-4 type-micro text-muted-foreground">
          <span>None right</span>
        </div>
        <div className="flex justify-between gap-4 type-micro text-muted-foreground">
          <span>{week(first.weeksAgo)}</span>
          <span>{week(last.weeksAgo)}</span>
        </div>
      </div>
      <DataTable
        label="Right answers in your reviews, by week"
        data={{
          rowHeader: "Week",
          columns: ["Right", "Answers"],
          rows: points.map((point) => ({
            label: week(point.weeksAgo),
            values: [point.correct, point.answers],
          })),
        }}
      />
    </figure>
  );
}
