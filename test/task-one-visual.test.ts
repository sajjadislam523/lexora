import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { SAMPLE_CHARTS } from "@/app/design-system/_fixtures";
import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import {
  axisTitle,
  barLayout,
  categoryPosition,
  horizontalPlotHeight,
  minPlotWidth,
  phonePlotWidth,
  seriesTable,
  valuePosition,
  valueScale,
  type SeriesChartData,
} from "@/components/lexora/task-one-visual/series-layout";
import { formatNumber } from "@/components/lexora/task-one-visual/text";
import { taskOneVisualSchema, type BarChartData } from "@/writing/schema/content";

import { loadPublishedContent } from "./published-content";
import { writingPromptFixtures } from "./writing-prompt-fixture";

type Axis = { min?: number; max?: number };

const base = { title: "Chart", text_alternative: "Summary." };
const axes = (values: number[], bounds: Axis) => ({
  category_axis: { label: "Year", categories: values.map((_, i) => `c${i}`) },
  value_axis: { label: "Value", unit: "units", ...bounds },
  series: [{ id: "one", label: "One", values }],
});
const line = (values: number[], bounds: Axis = {}): SeriesChartData => ({
  kind: "line",
  ...base,
  ...axes(values, bounds),
});
const bar = (
  values: number[],
  bounds: Axis = {},
  orientation: BarChartData["orientation"] = "vertical",
): BarChartData => ({ kind: "bar", ...base, orientation, ...axes(values, bounds) });

const render = (visual: SeriesChartData) =>
  renderToStaticMarkup(createElement(TaskOneVisual, { visual }));
const sample = (name: string) => SAMPLE_CHARTS.find((chart) => chart.name === name)!.visual;
/** Text as React writes it into HTML. */
const escaped = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("'", "&#x27;").replaceAll('"', "&quot;");

describe("the value axis", () => {
  it.each([
    ["vertical, whole", bar([120, 10], { min: 0, max: 150 }), [0, 25, 50, 75, 100, 125, 150]],
    ["a short whole axis", line([6, 24], { min: 0, max: 30 }), [0, 5, 10, 15, 20, 25, 30]],
    ["decimal values", line([13.5, 9.5], { min: 0, max: 20 }), [0, 5, 10, 15, 20]],
    ["horizontal", bar([8, 40], { min: 0, max: 45 }, "horizontal"), [0, 10, 20, 30, 40]],
    ["below zero", line([-12, 35], { min: -20, max: 40 }), [-20, -10, 0, 10, 20, 30, 40]],
    ["fractions", line([0.1, 0.55], { min: 0, max: 0.6 }), [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]],
    ["few whole steps", line([1, 3], { min: 0, max: 3 }), [0, 1, 2, 3]],
  ])("picks round steps: %s", (_, chart, ticks) => {
    expect(valueScale(chart).ticks).toEqual(ticks);
  });

  it("keeps authored bounds exactly, even between two ticks", () => {
    const scale = valueScale(bar([8, 40], { min: 0, max: 45 }, "horizontal"));
    expect(scale).toMatchObject({ min: 0, max: 45 });
    expect(valueScale(line([42, 58], { min: 40, max: 60 }))).toMatchObject({ min: 40, max: 60 });
  });

  it("extends a missing bound to the next tick, from zero", () => {
    expect(valueScale(bar([7, 4, 9, 3.5], {}, "horizontal"))).toEqual({
      min: 0,
      max: 10,
      ticks: [0, 2, 4, 6, 8, 10],
    });
    expect(valueScale(line([-8, 31]))).toMatchObject({ min: -10, max: 40 });
    expect(valueScale(line([-8, -3]))).toMatchObject({ max: 0 });
    expect(valueScale(line([52, 58], { max: 60 }))).toMatchObject({ min: 0, max: 60 });
  });

  it("starts bars at zero, whatever the authored minimum", () => {
    expect(valueScale(bar([6, 12], { min: 5, max: 15 })).min).toBe(0);
    expect(valueScale(line([6, 12], { min: 5, max: 15 })).min).toBe(5);
  });

  it("gives an axis with one value some length", () => {
    expect(valueScale(line([0, 0]))).toMatchObject({ min: 0, max: 1 });
    expect(valueScale(line([5, 5], { min: 5 }))).toMatchObject({ min: 5, max: 6 });
    expect(valueScale(line([0, 0], { max: 0 }))).toMatchObject({ min: -1, max: 0 });
  });

  it("never leaves a horizontal axis with only its zero", () => {
    const ticksOf = (min: number, max: number) =>
      valueScale(bar([min, max], { min, max }, "horizontal")).ticks;
    expect(ticksOf(-4_000, 4_000)).toEqual([-2_500, 0, 2_500]);
    expect(ticksOf(-20_000, 40_000).length).toBeGreaterThanOrEqual(2);
  });

  it("puts fewer long numbers side by side", () => {
    const millions = bar([900_000, 4_000_000], { min: 0, max: 5_000_000 }, "horizontal");
    expect(valueScale(millions).ticks.length).toBeLessThanOrEqual(3);
  });

  it.each([1e-4, 0.07, 1, 9, 37, 480, 4_000, 8_000, 12_345, 40_000, 400_000, 9_999_999])(
    "always has 2 to 9 ticks within the axis (up to %d)",
    (top) => {
      for (const chart of [
        ...[
          { min: -top, max: top },
          { min: -top / 2, max: top },
          { min: -top, max: top / 4 },
          { min: -top },
          { max: top },
        ].flatMap((bounds) => [
          bar([0, top / 5], bounds, "horizontal"),
          bar([0, top / 5], bounds),
          line([0, top / 5], bounds),
        ]),
        line([0, top]),
        line([-top / 3, top]),
        line([0, top], { min: 0, max: top }),
        bar([top / 2, top], {}, "horizontal"),
      ]) {
        const { min, max, ticks } = valueScale(chart);
        expect(ticks.length).toBeGreaterThanOrEqual(2);
        expect(ticks.length).toBeLessThanOrEqual(9);
        expect(ticks[0]).toBeGreaterThanOrEqual(min);
        expect(ticks.at(-1)).toBeLessThanOrEqual(max);
        for (const value of chart.series[0]!.values) {
          expect(value).toBeGreaterThanOrEqual(min);
          expect(value).toBeLessThanOrEqual(max);
        }
      }
    },
  );
});

describe("positions", () => {
  const scale = { min: 0, max: 150, ticks: [] };

  it("place values and categories as percentages", () => {
    expect(valuePosition(scale, 120)).toBe(80);
    expect(categoryPosition(0, 5)).toBe(10);
    expect(categoryPosition(4, 5)).toBe(90);
  });

  it("group a category's bars in series order, inside its band", () => {
    const [first, second] = [0, 1].map((s) => barLayout(scale, 60, [1, 5], [s, 2]));
    expect(first!.offset).toBeGreaterThan(20);
    expect(second!.offset).toBeGreaterThanOrEqual(first!.offset + first!.thickness);
    expect(second!.offset + second!.thickness).toBeLessThan(40);
    expect(first).toMatchObject({ from: 0, to: 40 });
  });

  it("draw a negative bar from zero the other way", () => {
    const around = { min: -50, max: 50, ticks: [] };
    expect(barLayout(around, -25, [0, 2], [0, 1])).toMatchObject({ from: 25, to: 50 });
    expect(barLayout(around, 25, [0, 2], [0, 1])).toMatchObject({ from: 50, to: 75 });
  });

  it("keep horizontal bars one thickness, however many there are", () => {
    const perRow = (categories: number) =>
      horizontalPlotHeight(bar(Array(categories).fill(1), {}, "horizontal")) / categories;
    expect(perRow(12)).toBe(perRow(2));
  });

  it("give every horizontal category room for a name on two lines", () => {
    const twoLines = 2 * 0.75 * 1.35; // type-micro
    expect(horizontalPlotHeight(bar([1, 2], {}, "horizontal")) / 2).toBeGreaterThan(twoLines);
  });
});

describe("words and figures", () => {
  it.each([
    ["Average wait", "days", "Average wait (days)"],
    ["Share of commuters", "%", "Share of commuters (%)"],
    ["Number of students", "students", "Number of students"],
    ["Student numbers", "students", "Student numbers (students)"],
  ])("title the axis “%s” in %s", (label, unit, title) => {
    expect(axisTitle({ label, unit })).toBe(title);
  });

  it("keep authored decimals and group thousands", () => {
    expect([13.5, 1280, -4, 0.125].map(formatNumber)).toEqual(["13.5", "1,280", "-4", "0.125"]);
  });

  it("make a table with categories as rows and series as columns", () => {
    const visual = taskOneVisualSchema.parse(
      writingPromptFixtures()["task-1-library-visits"]!.visual,
    ) as BarChartData;
    expect(seriesTable(visual)).toEqual({
      caption: "Visits per resident (visits a year)",
      rowHeader: "District",
      columns: ["2010", "2020"],
      rows: [
        { label: "Northgate", values: [7, 5] },
        { label: "Harbourside", values: [4, 6] },
        { label: "Old Town", values: [9, 6] },
        { label: "Riverside", values: [5, 3.5] },
      ],
    });
  });
});

/** The summary is there, and the table holds exactly the chart's labels and figures. */
function expectAllData(visual: SeriesChartData, name: string) {
  const html = render(visual);
  expect(html, name).toContain(`<p class="sr-only">${escaped(visual.text_alternative)}</p>`);
  const table = html.slice(html.indexOf("<table"), html.indexOf("</table>"));
  const rows = table.split("<tr").slice(1);
  const cellsOf = (row: string) =>
    [...row.matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g)].map(([, text]) => text);
  expect(rows.map(cellsOf), name).toEqual([
    [visual.category_axis.label, ...visual.series.map((series) => series.label)].map(escaped),
    ...visual.category_axis.categories.map((category, i) => [
      escaped(category),
      ...visual.series.map((series) => formatNumber(series.values[i]!)),
    ]),
  ]);
  expect(rows[0]!.match(/scope="col"/g), name).toHaveLength(visual.series.length + 1);
  for (const row of rows.slice(1)) expect(row.match(/<th scope="row"/g), name).toHaveLength(1);
}

describe("the rendered figure", () => {
  it.each(SAMPLE_CHARTS)("is valid and carries all its data as text: $name", (sample) => {
    expect(taskOneVisualSchema.safeParse(sample.visual).error?.issues ?? []).toEqual([]);
    expectAllData(sample.visual, sample.name);
  });

  it("names the image by its kind and title, once, and hides the drawn labels", () => {
    const html = render(sample("Line graph"));
    expect(html).toMatch(/<svg role="img" aria-label="Line graph: Ways of getting to work/);
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html).toMatch(/<ul aria-hidden="true"[^>]*>.*Bicycle/);
  });

  it("draws one line per gap between points, and one marker per point and key entry", () => {
    const html = render(line([1, 2, 3, 4], { min: 0, max: 5 }));
    expect(html.match(/<line x1="[\d.]+%" y1="[\d.]+%" x2="[\d.]+%" y2="[\d.]+%">/g)).toHaveLength(
      3,
    );
    expect(html.match(/overflow="visible"/g)).toHaveLength(5);
  });

  it("tells series apart without colour", () => {
    const keyOf = (visual: SeriesChartData) => {
      const html = render(visual);
      const key = html.slice(html.indexOf("<ul"), html.indexOf("</ul>"));
      // Each entry's shape, with everything that names a colour taken out.
      return key
        .split("<li ")
        .slice(1)
        .map((entry) =>
          entry
            .slice(entry.indexOf("<svg"), entry.lastIndexOf("</svg>"))
            .replaceAll(/(fill|stroke)-chart-\d/g, "$1-series"),
        );
    };
    const lines = keyOf(sample("Line graph at the limits"));
    const bars = keyOf(sample("Bar chart with five series"));
    expect(lines).toHaveLength(6);
    expect(new Set(lines).size).toBe(6);
    expect(bars).toHaveLength(5);
    expect(new Set(bars).size).toBe(5);
  });

  it("gives each chart its own fill patterns, and uses only patterns it defines", () => {
    const html = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(TaskOneVisual, { visual: sample("Bar chart with five series") }),
        createElement(TaskOneVisual, { visual: sample("Bar chart with five series") }),
      ),
    );
    const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map(([, id]) => id!);
    expect(ids).toHaveLength(6); // hatch, dots and lines, twice
    expect(new Set(ids).size).toBe(6);
    const used = new Set([...html.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id!));
    expect([...used].sort()).toEqual([...ids].sort());
  });

  it("makes only a plot too wide for a phone a keyboard stop", () => {
    const wide = render(sample("Line graph at the limits"));
    expect(wide).toMatch(/tabindex="0" role="group" aria-label="Line/i);
    expect(wide).toContain("Scroll sideways to see the whole chart.");
    const narrow = render(sample("Line graph"));
    expect(narrow).not.toContain("tabindex");
    expect(narrow).not.toContain("Scroll sideways");
  });
});

describe("the authored prompts", () => {
  let charts: { id: string; visual: SeriesChartData }[];

  beforeAll(async () => {
    const { writingPrompts } = await loadPublishedContent();
    charts = writingPrompts.flatMap((prompt) =>
      prompt.task_type === "task_1" &&
      (prompt.visual.kind === "line" || prompt.visual.kind === "bar")
        ? [{ id: prompt.id, visual: prompt.visual }]
        : [],
    );
  });

  it("all render with their data, and none needs to scroll its plot on a phone", () => {
    expect(charts.length).toBeGreaterThanOrEqual(4);
    for (const { id, visual } of charts) {
      expectAllData(visual, id);
      const horizontal = visual.kind === "bar" && visual.orientation === "horizontal";
      if (!horizontal)
        expect(minPlotWidth(visual), id).toBeLessThanOrEqual(phonePlotWidth(valueScale(visual)));
    }
  });
});
