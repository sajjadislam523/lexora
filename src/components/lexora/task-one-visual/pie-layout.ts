/**
 * Where everything in a pie chart goes, from the prompt's data. Pure: angles are degrees clockwise
 * from 12 o'clock, and the circle has a radius of 50 around 0,0 (the SVG's `viewBox`).
 */
import type { PieChartData } from "@/writing/schema/content";

import type { FigureTableData } from "./table-layout";
import { formatNumber, MICRO_CHAR_REM } from "./text";

const RADIUS = 50;
/** How far from the centre a label starts: just outside the rim. */
const LABEL_RADIUS = 56;

/** The pie's radius on a 320px screen, in rem, where its labels have the least room. */
const SMALLEST_RADIUS_REM = 3.7;
const LABEL_HEIGHT_REM = 1;
const LABEL_PADDING_REM = 0.15;
const NUDGE = 0.5;
const MAX_PASSES = 1000;

/** Segments are lettered in order, so a slice can be found in the key without its colour. */
export const segmentLetter = (index: number) => String.fromCharCode(65 + index);

export type Slice = {
  /** The segment's place in the key. */
  index: number;
  text: string;
  start: number;
  end: number;
  /** Where the label sits. Normally the middle of the slice; further round when crowded. */
  labelAngle: number;
  /** The label has left its slice, so a line joins them. */
  hasLeader: boolean;
};

const round = (value: number) => Number(value.toFixed(3));

/** A point on a circle around the pie's centre. */
export function pointAt(angle: number, radius = RADIUS) {
  const radians = (angle * Math.PI) / 180;
  return { x: round(Math.sin(radians) * radius), y: round(-Math.cos(radians) * radius) };
}

/** Where a label's box lies on the smallest pie, in rem from the centre. */
function labelBox(angle: number, text: string) {
  const out = pointAt(angle, 1);
  const width = text.length * MICRO_CHAR_REM + LABEL_PADDING_REM;
  const reach = (SMALLEST_RADIUS_REM * LABEL_RADIUS) / RADIUS;
  return {
    x: out.x * (reach + width / 2),
    y: out.y * (reach + LABEL_HEIGHT_REM / 2),
    width,
  };
}

/** Whether two labels would touch on the smallest pie. */
export function labelsTouch(
  a: Pick<Slice, "labelAngle" | "text">,
  b: Pick<Slice, "labelAngle" | "text">,
) {
  const [one, two] = [labelBox(a.labelAngle, a.text), labelBox(b.labelAngle, b.text)];
  return (
    Math.abs(one.x - two.x) < (one.width + two.width) / 2 &&
    Math.abs(one.y - two.y) < LABEL_HEIGHT_REM
  );
}

/** Turns labels away from each other, a little at a time, until no two neighbours touch. */
function spreadLabels(slices: Slice[]) {
  // Each label with the next one round, the last with the first. Two labels are only one pair.
  const pairs = slices.length === 2 ? 1 : slices.length;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < pairs; i++) {
      const [here, next] = [slices[i]!, slices[(i + 1) % slices.length]!];
      if (here === next || !labelsTouch(here, next)) continue;
      here.labelAngle -= NUDGE;
      next.labelAngle += NUDGE;
      moved = true;
    }
    if (!moved) return;
  }
}

/** One pie's slices, sized by their share of its actual total: rounded figures may not reach 100. */
export function pieSlices(values: number[]): Slice[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  let start = 0;
  const slices = values.flatMap((value, index) => {
    if (value === 0) return [];
    const end = start + (value / total) * 360;
    const slice: Slice = {
      index,
      text: `${segmentLetter(index)} ${formatNumber(value)}%`,
      start,
      end,
      labelAngle: (start + end) / 2,
      hasLeader: false,
    };
    start = end;
    return [slice];
  });
  spreadLabels(slices);
  for (const slice of slices) {
    const middle = (slice.start + slice.end) / 2;
    slice.hasLeader = Math.abs(slice.labelAngle - middle) > (slice.end - slice.start) / 2;
  }
  return slices;
}

/** A slice's outline. Null when it fills the pie: an arc can't end where it starts. */
export function slicePath({ start, end }: Pick<Slice, "start" | "end">) {
  if (end - start > 359.999) return null;
  const [from, to] = [pointAt(start), pointAt(end)];
  const large = end - start > 180 ? 1 : 0;
  return `M0 0 L${from.x} ${from.y} A${RADIUS} ${RADIUS} 0 ${large} 1 ${to.x} ${to.y} Z`;
}

/** The line from a slice's rim to a label that has moved away from it. */
export function leaderLine({ start, end, labelAngle }: Slice) {
  const from = pointAt((start + end) / 2);
  const to = pointAt(labelAngle, LABEL_RADIUS - 1);
  return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
}

/**
 * A label's CSS place: a point just outside the rim, and a shift that moves its box outwards from
 * there, so it clears the pie whichever side it is on.
 */
export function labelStyle({ labelAngle }: Pick<Slice, "labelAngle">) {
  const at = pointAt(labelAngle, LABEL_RADIUS);
  const out = pointAt(labelAngle, RADIUS);
  return {
    left: `${round(50 + at.x)}%`,
    top: `${round(50 + at.y)}%`,
    transform: `translate(${round(out.x - 50)}%, ${round(out.y - 50)}%)`,
  };
}

/** The exact shares: segments as rows, pies as columns. The content format doesn't name segments. */
export function pieTable({ segments, charts }: PieChartData): FigureTableData {
  return {
    caption: "Share (%)",
    rowHeader: "Category",
    columns: charts.map((chart) => chart.label),
    rows: segments.map(({ label }, index) => ({
      label,
      values: charts.map((chart) => chart.values[index]!),
    })),
  };
}
