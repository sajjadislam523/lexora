/**
 * Where everything in a line or bar chart goes, from the prompt's data. Pure: positions are
 * percentages of the plot and sizes are in rem, so the drawing needs no measuring in the browser.
 * The content schema guarantees one value per category in every series.
 */
import type { BarChartData, LineChartData } from "@/writing/schema/content";

import type { DataTableData } from "./data-table";

export type SeriesChartData = LineChartData | BarChartData;

/** What a figure, less the gap beside its value axis, has for both on a 390px screen. In rem. */
const PHONE_REM = 19.25;

/** The most steps on a value axis. Horizontal bars set their labels side by side, so fewer fit. */
const MAX_STEPS = 8;
const MAX_HORIZONTAL_STEPS = 5;
/** The narrowest plot of a horizontal bar chart on a 390px screen. */
const HORIZONTAL_PLOT_REM = 10;

/** The width of one `type-micro` character, and the space between two labels. */
const CHAR_REM = 0.47;
const LABEL_GAP_REM = 0.4;

/** How much of its category's band a group of bars fills, and a bar of its own share. */
const GROUP_SHARE = 0.76;
const BAR_SHARE = 0.9;

// One fixed locale, so the server and the browser print the same text; authored decimals stay.
const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 6 });
export const formatNumber = (value: number) => numberFormat.format(value);

/** Clears floating-point noise: 0.30000000000000004 is 0.3. */
const clean = (value: number) => Number(value.toPrecision(12));

export type ValueScale = { min: number; max: number; ticks: number[] };

/** The lowest and highest value the axis must show, before it is rounded out to a tick. */
function extent({ kind, value_axis: { min, max }, series }: SeriesChartData) {
  const values = series.flatMap((one) => one.values);
  // A missing bound includes 0; bars always do, so their lengths stay honest.
  let low = min ?? Math.min(0, ...values);
  let high = max ?? Math.max(0, ...values);
  if (kind === "bar") {
    low = Math.min(low, 0);
    high = Math.max(high, 0);
  }
  // Every value is the same as the only bound: give the axis some length.
  if (low === high) {
    if (max !== undefined && min === undefined) low = high - 1;
    else high = low + 1;
  }
  return { low, high, whole: [...values, low, high].every(Number.isInteger) };
}

function maxSteps(chart: SeriesChartData, low: number, high: number) {
  if (chart.kind !== "bar" || chart.orientation !== "horizontal") return MAX_STEPS;
  const longest = Math.max(formatNumber(low).length, formatNumber(high).length);
  const fitting = Math.floor(HORIZONTAL_PLOT_REM / (longest * CHAR_REM + LABEL_GAP_REM));
  return Math.min(MAX_HORIZONTAL_STEPS, Math.max(2, fitting));
}

/**
 * The value axis. Authored bounds are used exactly; a missing one extends to the next tick. Steps
 * are 1, 2, 2.5 or 5 × 10ⁿ, whole when every value is, and preferably meet both bounds.
 */
export function valueScale(chart: SeriesChartData): ValueScale {
  const { min: authoredMin, max: authoredMax } = chart.value_axis;
  const { low, high, whole } = extent(chart);
  const limit = maxSteps(chart, low, high);

  const power = Math.floor(Math.log10((high - low) / limit));
  const options = [power, power + 1, power + 2]
    .flatMap((exponent) => [1, 2, 2.5, 5].map((digit) => clean(digit * 10 ** exponent)))
    .filter((step) => !whole || Number.isInteger(step))
    .map((step) => {
      const min = authoredMin === undefined ? clean(Math.floor(clean(low / step)) * step) : low;
      const max = authoredMax === undefined ? clean(Math.ceil(clean(high / step)) * step) : high;
      const first = Math.ceil(clean(min / step));
      const last = Math.floor(clean(max / step));
      const meetsBounds = [min, max].every((bound) => Number.isInteger(clean(bound / step)));
      return { step, min, max, first, last, steps: clean((max - min) / step), meetsBounds };
    })
    // One tick gives nothing to read a value against.
    .filter(({ first, last }) => last > first);

  const fitting = options.filter(({ steps }) => steps <= limit);
  const roomy = fitting.filter(({ steps }) => steps >= limit / 2);
  const meeting = roomy.filter(({ meetsBounds }) => meetsBounds);
  const [best = fitting[0] ?? options.at(-1)!] = [...(meeting.length > 0 ? meeting : roomy)].sort(
    (a, b) => Math.abs(a.steps - 5) - Math.abs(b.steps - 5),
  );

  const { step, min, max, first, last } = best;
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => clean((first + i) * step));
  return { min, max, ticks };
}

/** How far along the value axis a value sits, from 0 (its lowest) to 100. */
export function valuePosition({ min, max }: Pick<ValueScale, "min" | "max">, value: number) {
  return clean(((value - min) / (max - min)) * 100);
}

/** The middle of a category's band, from 0 to 100. */
export function categoryPosition(index: number, count: number) {
  return clean(((index + 0.5) / count) * 100);
}

/** A bar: its place across the category axis, and its extent along the value axis. */
export type Bar = { offset: number; thickness: number; from: number; to: number };

export function barLayout(
  scale: ValueScale,
  value: number,
  [category, categories]: [index: number, count: number],
  [series, seriesCount]: [index: number, count: number],
): Bar {
  const band = 100 / categories;
  const slot = (band * GROUP_SHARE) / seriesCount;
  const thickness = slot * BAR_SHARE;
  const groupStart = category * band + (band * (1 - GROUP_SHARE)) / 2;
  const ends = [valuePosition(scale, 0), valuePosition(scale, value)];
  return {
    offset: clean(groupStart + series * slot + (slot - thickness) / 2),
    thickness: clean(thickness),
    from: Math.min(...ends),
    to: Math.max(...ends),
  };
}

/** "Average wait (days)", or the label alone when it already names the unit. */
export function axisTitle({ label, unit }: { label: string; unit: string }) {
  const namesUnit = ` ${label.toLowerCase()} `.includes(` ${unit.toLowerCase()} `);
  return namesUnit ? label : `${label} (${unit})`;
}

/**
 * The narrowest readable plot of a vertical chart, in rem: room for the longest word of any
 * category label, and for every bar of a group.
 */
export function minPlotWidth(chart: SeriesChartData) {
  const { categories } = chart.category_axis;
  const words = categories.flatMap((category) => category.split(/\s+/));
  const forLabel = Math.max(...words.map((word) => word.length)) * CHAR_REM + LABEL_GAP_REM;
  const forBars = chart.kind === "bar" ? chart.series.length * 0.5 + 0.5 : 0;
  return clean(categories.length * Math.max(forLabel, forBars));
}

/** The longest value printed along the axis, in characters. */
export const longestTick = ({ ticks }: ValueScale) =>
  Math.max(...ticks.map((tick) => formatNumber(tick).length));

/** The widest plot that fits beside its values on a 390px screen, in rem. */
export const phonePlotWidth = (scale: ValueScale) => PHONE_REM - longestTick(scale) * CHAR_REM;

/**
 * Horizontal bars keep their thickness, so the plot grows with their number. Every category has
 * room for a name on two lines. In rem.
 */
export function horizontalPlotHeight({ category_axis, series }: BarChartData) {
  return category_axis.categories.length * Math.max(series.length * 0.875 + 0.75, 2.25);
}

/** The chart's exact figures: categories as rows, series as columns. */
export function seriesTable(chart: SeriesChartData): DataTableData {
  return {
    caption: axisTitle(chart.value_axis),
    rowHeader: chart.category_axis.label,
    columns: chart.series.map((series) => series.label),
    rows: chart.category_axis.categories.map((label, index) => ({
      label,
      values: chart.series.map((series) => series.values[index]!),
    })),
  };
}
