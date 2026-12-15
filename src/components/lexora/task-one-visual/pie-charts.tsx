import { useId } from "react";

import type { PieChartData } from "@/writing/schema/content";

import { FillPattern } from "./fill-pattern";
import { labelStyle, leaderLine, pieSlices, segmentLetter, slicePath } from "./pie-layout";

/**
 * How each segment looks, in order (DESIGN.md §3.8). Its letter is what identifies it without
 * colour, so most slices are solid. There are six chart colours: the last two segments repeat the
 * first two, hatched.
 */
const SEGMENT_STYLES: { fill: string; stroke: string; hatched?: boolean }[] = [
  { fill: "fill-chart-1", stroke: "stroke-chart-1" },
  { fill: "fill-chart-2", stroke: "stroke-chart-2" },
  { fill: "fill-chart-3", stroke: "stroke-chart-3" },
  { fill: "fill-chart-4", stroke: "stroke-chart-4" },
  { fill: "fill-chart-5", stroke: "stroke-chart-5" },
  { fill: "fill-chart-6", stroke: "stroke-chart-6" },
  { fill: "fill-chart-1", stroke: "stroke-chart-1", hatched: true },
  { fill: "fill-chart-2", stroke: "stroke-chart-2", hatched: true },
];

/** A segment's fill, for its slice and its swatch in the key. */
function fillOf(index: number, patterns: string) {
  const { fill, hatched } = SEGMENT_STYLES[index]!;
  return hatched ? { fill: `url(#${patterns}-${index})` } : { className: fill };
}

function Pie({ chart, patterns }: { chart: PieChartData["charts"][number]; patterns: string }) {
  const slices = pieSlices(chart.values);
  const zeros = chart.values.flatMap((value, i) => (value === 0 ? [`${segmentLetter(i)} 0%`] : []));
  return (
    <div className="w-full max-w-76">
      <p className="text-center type-label text-foreground">{chart.label}</p>
      {/* The margins hold the labels. The SVG scales, so it has no text in it. */}
      <div className="relative mx-16 my-7 aspect-square">
        <svg viewBox="-50 -50 100 100" className="size-full overflow-visible">
          {slices.map((slice) => {
            const path = slicePath(slice);
            return (
              <g key={slice.index} {...fillOf(slice.index, patterns)}>
                {path ? (
                  <path
                    d={path}
                    className="stroke-card"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : (
                  <circle r={50} />
                )}
              </g>
            );
          })}
          {slices.map((slice) =>
            slice.hasLeader ? (
              <line
                key={slice.index}
                {...leaderLine(slice)}
                className="stroke-muted-foreground"
                vectorEffect="non-scaling-stroke"
              />
            ) : null,
          )}
        </svg>
        {slices.map((slice) => (
          <span
            key={slice.index}
            className="absolute type-micro whitespace-nowrap text-foreground tabular-nums"
            style={labelStyle(slice)}
          >
            {slice.text}
          </span>
        ))}
      </div>
      {zeros.length > 0 ? (
        <p className="text-center type-micro text-muted-foreground">
          {zeros.join(", ")} (no slice)
        </p>
      ) : null}
    </div>
  );
}

/**
 * One to four pies that share their segments. Everything is one image to a screen reader, because
 * the data table carries the same labels and shares.
 */
export function PieCharts({ chart, name }: { chart: PieChartData; name: string }) {
  const patterns = `pie-${useId().replace(/[^\w-]/g, "")}`;
  return (
    <div role="img" aria-label={name} className="space-y-5">
      <svg width={0} height={0} className="absolute">
        <defs>
          {chart.segments.map(({ id }, index) => {
            const { fill, stroke, hatched } = SEGMENT_STYLES[index]!;
            return hatched ? (
              <FillPattern
                key={id}
                id={`${patterns}-${index}`}
                kind="hatch"
                fill={fill}
                stroke={stroke}
              />
            ) : null;
          })}
        </defs>
      </svg>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
        {chart.segments.map(({ id, label }, index) => (
          <li key={id} className="flex items-center gap-2 type-caption text-foreground">
            <span className="type-micro">{segmentLetter(index)}</span>
            <svg width={14} height={14} className="shrink-0">
              <g {...fillOf(index, patterns)}>
                <rect width={14} height={14} />
              </g>
            </svg>
            {label}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-6">
        {chart.charts.map((pie) => (
          <Pie key={pie.label} chart={pie} patterns={patterns} />
        ))}
      </div>
    </div>
  );
}
