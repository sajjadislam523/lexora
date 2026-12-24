/**
 * The geometry of a Task 1 map (docs/specs/phase-20-task-1-maps.md): whether a feature's label
 * fits and can be read, and where the feature is, in words. Pure and client-safe: the content
 * schema checks maps with it, and the visual draws them with it.
 *
 * A map is a grid of 16 by 12 units, north at the top. On the narrowest supported screen (320px)
 * a unit is just under 1rem, so one line of label text is one unit high and a character about
 * half a unit wide.
 */
import type { MapLabelPosition } from "./schema/vocabulary";
import { MAP_GRID } from "./schema/vocabulary";

type Rect = { x: number; y: number; w: number; h: number };
export type MapShape = Rect & { label: string; label_at: MapLabelPosition };

const CHAR_UNITS = 0.5;

/** The label wrapped as a browser wraps it: the longest line in characters, and the lines. */
function wrap(label: string, width: number) {
  const room = Math.floor(width / CHAR_UNITS);
  const lines: number[] = [];
  for (const { length } of label.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && last + 1 + length <= room)
      lines[lines.length - 1] = last + 1 + length;
    else lines.push(length);
  }
  return { longest: Math.max(...lines), lines: lines.length };
}

/** Whether the label fits inside its feature, on as many lines as it needs. */
export function labelFits({ label, w, h }: MapShape) {
  const { longest, lines } = wrap(label, w);
  return longest * CHAR_UNITS <= w && lines <= h;
}

/** Where the label's text is: in the middle, or at one end of the feature's longer side. */
export function labelBox({ label, label_at, x, y, w, h }: MapShape): Rect {
  const { longest, lines } = wrap(label, w);
  const width = Math.min(longest * CHAR_UNITS, w);
  const height = Math.min(lines, h);
  const along = (from: number, side: number, size: number, moves: boolean) =>
    !moves || label_at === "middle"
      ? from + (side - size) / 2
      : label_at === "start"
        ? from
        : from + side - size;
  return { x: along(x, w, width, w >= h), y: along(y, h, height, h > w), w: width, h: height };
}

export const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const third = (centre: number, size: number) => Math.min(2, Math.floor((centre / size) * 3));

/** Where a feature is, in words: "north-west", "centre", "south, from west to east". */
export function positionOf({ x, y, w, h }: Rect) {
  const row = ["north", "", "south"][third(y + h / 2, MAP_GRID.height)]!;
  const column = ["west", "", "east"][third(x + w / 2, MAP_GRID.width)]!;
  if (w >= MAP_GRID.width * 0.75) return `${row || "centre"}, from west to east`;
  if (h >= MAP_GRID.height * 0.75) return `${column || "centre"}, from north to south`;
  return [row, column].filter(Boolean).join("-") || "centre";
}
