import { useId } from "react";

import { cn } from "@/lib/utils";
import type { BarChartData } from "@/writing/schema/content";

import {
  axisTitle,
  barLayout,
  categoryPosition,
  formatNumber,
  horizontalPlotHeight,
  longestTick,
  minPlotWidth,
  phonePlotWidth,
  valuePosition,
  valueScale,
  type SeriesChartData,
  type ValueScale,
} from "./series-layout";

type SeriesStyle = {
  stroke: string;
  fill: string;
  marker: "circle" | "square" | "triangle" | "diamond";
  hollow?: boolean;
  /** The line's dashes; solid without. */
  dash?: string;
  /** Undefined for the sixth series: the content format allows six lines but five bars. */
  bar?: "solid" | "hatch" | "outline" | "dots" | "lines";
};

/** How each series looks, in order (DESIGN.md §3.8). Each differs from the rest without colour. */
const SERIES_STYLES: SeriesStyle[] = [
  { stroke: "stroke-chart-1", fill: "fill-chart-1", marker: "circle", bar: "solid" },
  { stroke: "stroke-chart-2", fill: "fill-chart-2", marker: "square", dash: "6 4", bar: "hatch" },
  {
    stroke: "stroke-chart-3",
    fill: "fill-chart-3",
    marker: "triangle",
    dash: "2 3",
    bar: "outline",
  },
  {
    stroke: "stroke-chart-4",
    fill: "fill-chart-4",
    marker: "diamond",
    dash: "9 3 2 3",
    bar: "dots",
  },
  { stroke: "stroke-chart-5", fill: "fill-chart-5", marker: "circle", hollow: true, bar: "lines" },
  {
    stroke: "stroke-chart-6",
    fill: "fill-chart-6",
    marker: "square",
    hollow: true,
    dash: "12 5",
  },
];

const styleOf = (index: number) => SERIES_STYLES[index]!;
const percent = (value: number) => `${value}%`;

// ── Marks ──────────────────────────────────────────────────────────────────────────────────

const MARKER_SHAPES = {
  circle: <circle r={4} />,
  square: <rect x={-3.75} y={-3.75} width={7.5} height={7.5} />,
  triangle: <path d="M0 -5 L4.75 3.75 L-4.75 3.75 Z" />,
  diamond: <path d="M0 -5.25 L5.25 0 L0 5.25 L-5.25 0 Z" />,
};

/** A point's marker, centred on `x`, `y`, with a halo that lifts it off the lines it crosses. */
function Marker({ index, x, y }: { index: number; x: string | number; y: string | number }) {
  const { marker, hollow, fill, stroke } = styleOf(index);
  return (
    <svg x={x} y={y} overflow="visible">
      <g className="fill-card stroke-card" strokeWidth={3} strokeLinejoin="round">
        {MARKER_SHAPES[marker]}
      </g>
      <g className={cn(hollow ? "fill-card" : fill, stroke)} strokeWidth={hollow ? 2 : 0}>
        {MARKER_SHAPES[marker]}
      </g>
    </svg>
  );
}

const TILE = 5;

/** The fills that tell bars apart. The key's swatches use the same ones. */
function BarPatterns({ id, count }: { id: string; count: number }) {
  return (
    <defs>
      {SERIES_STYLES.slice(0, count).map(({ bar, stroke, fill }, index) =>
        bar === "hatch" || bar === "dots" || bar === "lines" ? (
          <pattern
            key={bar}
            id={`${id}-${index}`}
            width={TILE}
            height={TILE}
            patternUnits="userSpaceOnUse"
            patternTransform={bar === "hatch" ? "rotate(45)" : undefined}
          >
            <rect width={TILE} height={TILE} className="fill-card" />
            {bar === "hatch" ? (
              <line x1={1} x2={1} y1={0} y2={TILE} strokeWidth={2} className={stroke} />
            ) : null}
            {bar === "dots" ? <circle cx={2.5} cy={2.5} r={1.4} className={fill} /> : null}
            {bar === "lines" ? (
              <line x1={0} x2={TILE} y1={2} y2={2} strokeWidth={1.75} className={stroke} />
            ) : null}
          </pattern>
        ) : null,
      )}
    </defs>
  );
}

type Box = Record<"x" | "y" | "width" | "height", string | number>;

function BarRect({ index, patterns, box }: { index: number; patterns: string; box: Box }) {
  const { bar, fill, stroke } = styleOf(index);
  const plain = bar === "solid" || bar === "outline";
  return (
    <rect
      {...box}
      strokeWidth={1.5}
      fill={plain ? undefined : `url(#${patterns}-${index})`}
      className={cn(stroke, bar === "solid" && fill, bar === "outline" && "fill-card")}
    />
  );
}

function Lines({ chart, scale }: { chart: SeriesChartData; scale: ValueScale }) {
  const count = chart.category_axis.categories.length;
  const x = (index: number) => percent(categoryPosition(index, count));
  const y = (value: number) => percent(100 - valuePosition(scale, value));
  return (
    <>
      {chart.series.map(({ id, values }, s) => (
        <g key={id} className={styleOf(s).stroke} strokeWidth={2} strokeDasharray={styleOf(s).dash}>
          {values.slice(1).map((value, i) => (
            <line key={i} x1={x(i)} y1={y(values[i]!)} x2={x(i + 1)} y2={y(value)} />
          ))}
        </g>
      ))}
      {/* After every line, so none crosses a marker. */}
      {chart.series.map(({ id, values }, s) => (
        <g key={id}>
          {values.map((value, i) => (
            <Marker key={i} index={s} x={x(i)} y={y(value)} />
          ))}
        </g>
      ))}
    </>
  );
}

type BarsProps = { chart: BarChartData; scale: ValueScale; patterns: string };

function Bars({ chart, scale, patterns }: BarsProps) {
  const { categories } = chart.category_axis;
  return chart.series.map(({ id, values }, s) => (
    <g key={id}>
      {values.map((value, c) => {
        const { offset, thickness, from, to } = barLayout(
          scale,
          value,
          [c, categories.length],
          [s, chart.series.length],
        );
        const length = percent(to - from);
        const box: Box =
          chart.orientation === "horizontal"
            ? { x: percent(from), y: percent(offset), width: length, height: percent(thickness) }
            : {
                x: percent(offset),
                y: percent(100 - to),
                width: percent(thickness),
                height: length,
              };
        return <BarRect key={c} index={s} patterns={patterns} box={box} />;
      })}
    </g>
  ));
}

function Gridlines({ scale, horizontal }: { scale: ValueScale; horizontal?: boolean }) {
  return scale.ticks.map((tick) => {
    const at = valuePosition(scale, tick);
    const ends = horizontal
      ? { x1: percent(at), x2: percent(at), y1: "0%", y2: "100%" }
      : { x1: "0%", x2: "100%", y1: percent(100 - at), y2: percent(100 - at) };
    return (
      <line
        key={tick}
        {...ends}
        shapeRendering="crispEdges"
        className={tick === 0 ? "stroke-input" : "stroke-border"}
      />
    );
  });
}

// ── Around the plot ────────────────────────────────────────────────────────────────────────
// All hidden from screen readers: the data table carries the same labels and figures.

function ChartKey({ chart, patterns }: { chart: SeriesChartData; patterns: string }) {
  return (
    <ul aria-hidden className="flex flex-wrap gap-x-5 gap-y-1.5">
      {chart.series.map(({ id, label }, s) => (
        <li key={id} className="flex items-center gap-2 type-caption text-foreground">
          {chart.kind === "line" ? (
            <svg width={36} height={14} className="shrink-0 overflow-visible">
              <line
                x1={0}
                x2={36}
                y1={7}
                y2={7}
                strokeWidth={2}
                strokeDasharray={styleOf(s).dash}
                className={styleOf(s).stroke}
              />
              <Marker index={s} x={18} y={7} />
            </svg>
          ) : (
            <svg width={20} height={14} className="shrink-0">
              <BarRect index={s} patterns={patterns} box={{ x: 1, y: 1, width: 18, height: 12 }} />
            </svg>
          )}
          {label}
        </li>
      ))}
    </ul>
  );
}

function AxisTitle({ children, className }: { children: string; className?: string }) {
  return (
    <p aria-hidden className={cn("type-caption text-muted-foreground", className)}>
      {children}
    </p>
  );
}

// ── The two layouts ────────────────────────────────────────────────────────────────────────

type ChartProps = { name: string; scale: ValueScale; patterns: string };

/** Values up the side and categories along the bottom: every line graph, and most bar charts. */
function VerticalChart({ chart, name, scale, patterns }: ChartProps & { chart: SeriesChartData }) {
  const minWidth = minPlotWidth(chart);
  const scrolls = minWidth > phonePlotWidth(scale);
  return (
    <div>
      <AxisTitle>{axisTitle(chart.value_axis)}</AxisTitle>
      <div className="flex gap-2">
        {/* Outside the scroller, so the values stay beside the plot. */}
        <div
          aria-hidden
          className="shrink-0 pt-3 type-micro text-muted-foreground"
          style={{ width: `${longestTick(scale)}ch` }}
        >
          <div className="relative h-64 sm:h-72">
            {scale.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2 tabular-nums"
                style={{ top: percent(100 - valuePosition(scale, tick)) }}
              >
                {formatNumber(tick)}
              </span>
            ))}
          </div>
        </div>
        <div
          className={cn(
            "min-w-0 flex-1 pt-3",
            scrolls &&
              "overflow-x-auto rounded-xs pb-2 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
          {...(scrolls && {
            tabIndex: 0,
            role: "group",
            "aria-label": `${name} (scrolls sideways)`,
          })}
        >
          <div style={scrolls ? { minWidth: `${minWidth}rem` } : undefined}>
            <svg role="img" aria-label={name} className="h-64 w-full overflow-visible sm:h-72">
              <Gridlines scale={scale} />
              {chart.kind === "line" ? (
                <Lines chart={chart} scale={scale} />
              ) : (
                <>
                  <BarPatterns id={patterns} count={chart.series.length} />
                  <Bars chart={chart} scale={scale} patterns={patterns} />
                </>
              )}
            </svg>
            <ul aria-hidden className="mt-2 flex type-micro text-muted-foreground">
              {chart.category_axis.categories.map((category) => (
                <li key={category} className="min-w-0 flex-1 text-center">
                  {category}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <AxisTitle className="mt-1.5 text-center">{chart.category_axis.label}</AxisTitle>
    </div>
  );
}

/** Categories down the side and values along the bottom, for longer category names. */
function HorizontalChart({ chart, name, scale, patterns }: ChartProps & { chart: BarChartData }) {
  const height = { height: `${horizontalPlotHeight(chart)}rem` };
  return (
    <div>
      <AxisTitle>{chart.category_axis.label}</AxisTitle>
      <div className="mt-2 flex gap-2">
        <ul
          aria-hidden
          className="flex max-w-2/5 shrink-0 flex-col type-micro text-muted-foreground"
          style={height}
        >
          {chart.category_axis.categories.map((category) => (
            <li key={category} className="flex min-h-0 flex-1 items-center justify-end text-right">
              <span className="min-w-0 wrap-break-word">{category}</span>
            </li>
          ))}
        </ul>
        {/* Padded by half of the last value, which is centred on its gridline. */}
        <div className="min-w-0 flex-1" style={{ paddingRight: `${longestTick(scale) / 2}ch` }}>
          <svg role="img" aria-label={name} className="w-full overflow-visible" style={height}>
            <Gridlines scale={scale} horizontal />
            <BarPatterns id={patterns} count={chart.series.length} />
            <Bars chart={chart} scale={scale} patterns={patterns} />
          </svg>
          <div aria-hidden className="relative mt-1.5 h-4 type-micro text-muted-foreground">
            {scale.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute -translate-x-1/2 tabular-nums"
                style={{ left: percent(valuePosition(scale, tick)) }}
              >
                {formatNumber(tick)}
              </span>
            ))}
          </div>
          <AxisTitle className="mt-1 text-center">{axisTitle(chart.value_axis)}</AxisTitle>
        </div>
      </div>
    </div>
  );
}

/**
 * A line or bar chart. The SVG has no `viewBox`, so strokes and markers keep their size at any
 * width; every position in it is a percentage from `series-layout.ts`, and all text is HTML.
 */
export function SeriesChart({ chart, name }: { chart: SeriesChartData; name: string }) {
  // A fill pattern is found by its id in the whole page, so each chart needs its own.
  const patterns = `chart-${useId().replace(/[^\w-]/g, "")}`;
  const props = { name, scale: valueScale(chart), patterns };
  return (
    <div className="space-y-4">
      <ChartKey chart={chart} patterns={patterns} />
      {chart.kind === "bar" && chart.orientation === "horizontal" ? (
        <HorizontalChart chart={chart} {...props} />
      ) : (
        <VerticalChart chart={chart} {...props} />
      )}
    </div>
  );
}
