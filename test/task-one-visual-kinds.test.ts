import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { SAMPLE_VISUALS } from "@/app/design-system/_fixtures";
import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import { mapTable } from "@/components/lexora/task-one-visual/map-layout";
import {
  labelStyle,
  labelsTouch,
  leaderLine,
  pieSlices,
  segmentLetter,
  slicePath,
} from "@/components/lexora/task-one-visual/pie-layout";
import {
  isNumeric,
  OPEN_TABLE_REM,
  tableMinWidth,
  type FigureTableData,
} from "@/components/lexora/task-one-visual/table-layout";
import { formatNumber } from "@/components/lexora/task-one-visual/text";
import {
  taskOneVisualSchema,
  type PieChartData,
  type ProcessData,
  type TableData,
  type TaskOneVisualData,
} from "@/writing/schema/content";

import { loadPublishedContent } from "./published-content";

/** Pie charts, tables and processes. Line and bar charts are in task-one-visual.test.ts. */

const base = { title: "Figure", text_alternative: "Summary." };
const pie = (...charts: number[][]): PieChartData => ({
  kind: "pie",
  ...base,
  segments: charts[0]!.map((_, i) => ({ id: `s${i}`, label: `Segment ${i}` })),
  charts: charts.map((values, i) => ({ label: `Pie ${i}`, values })),
});
const table = (columns: string[], rows: (number | string)[][], unit?: string): TableData => ({
  kind: "table",
  ...base,
  unit,
  row_header: "Row",
  columns,
  rows: rows.map((values, i) => ({ label: `Row ${i}`, values })),
});
const process = (labels: string[], cycle = false): ProcessData => ({
  kind: "process",
  ...base,
  cycle,
  stages: labels.map((label, i) => ({ id: `s${i}`, label })),
});

const render = (visual: TaskOneVisualData) =>
  renderToStaticMarkup(createElement(TaskOneVisual, { visual }));
/** What a reader sees in some HTML, with entities decoded and tags as spaces. */
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim();
/** Every row of the figure's table as `[row label, ...cells]`. */
const tableRows = (html: string) =>
  html
    .slice(html.indexOf("<tbody"), html.indexOf("</tbody>"))
    .split("<tr ")
    .slice(1)
    .map((row) =>
      [...row.matchAll(/<t[hd] [^>]*>(.*?)<\/t[hd]>/g)].map(([, cell]) => textOf(cell!)),
    );
const headings = (html: string) =>
  [...html.matchAll(/<th [^>]*scope="col"[^>]*>(.*?)<\/th>/g)].map(([, cell]) => textOf(cell!));

describe("pie slices", () => {
  it("go clockwise from the top, sized by their share", () => {
    const [first, second] = pieSlices([25, 75]);
    expect(first).toMatchObject({ index: 0, start: 0, end: 90, text: "A 25%" });
    expect(second).toMatchObject({ index: 1, start: 90, text: "B 75%" });
    expect(slicePath(first!)).toBe("M0 0 L0 -50 A50 50 0 0 1 50 0 Z"); // ends at 3 o'clock
    expect(slicePath(second!)).toContain("A50 50 0 1 1"); // the long way round
  });

  it("close the circle when rounded figures don't reach 100", () => {
    expect(pieSlices([33.2, 33.2, 33.2]).at(-1)!.end).toBeCloseTo(360, 9);
  });

  it("leave out a zero, and draw a lone slice as a circle", () => {
    const slices = pieSlices([0, 100]);
    expect(slices).toHaveLength(1);
    expect(slices[0]).toMatchObject({ index: 1, text: "B 100%" });
    expect(slicePath(slices[0]!)).toBeNull();
  });
});

describe("pie labels", () => {
  const moves = (values: number[]) =>
    pieSlices(values).map(({ start, end, labelAngle }) => Math.abs(labelAngle - (start + end) / 2));

  it("sit in the middle of their slices when there is room", () => {
    expect(moves([22, 30, 18, 10, 12, 8])).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("move a little apart when two are close, without a line", () => {
    const values = [38, 26, 12, 11, 5, 8];
    expect(moves(values).slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(moves(values)[4]).toBeGreaterThan(0);
    expect(Math.max(...moves(values))).toBeLessThan(5);
    expect(pieSlices(values).some((slice) => slice.hasLeader)).toBe(false);
  });

  it("are placed outside the rim, with the box moved away from the pie", () => {
    const place = (labelAngle: number) => labelStyle({ labelAngle });
    expect(place(0)).toEqual({ left: "50%", top: "-6%", transform: "translate(-50%, -100%)" });
    expect(place(90)).toEqual({ left: "106%", top: "50%", transform: "translate(0%, -50%)" });
    expect(place(180)).toEqual({ left: "50%", top: "106%", transform: "translate(-50%, 0%)" });
    expect(place(270)).toEqual({ left: "-6%", top: "50%", transform: "translate(-100%, -50%)" });
  });

  it("have a line that runs from the rim of their slice to just inside the label", () => {
    const [slice] = pieSlices([25, 75]);
    const line = leaderLine({ ...slice!, start: 80, end: 100, labelAngle: 180 });
    expect(line.x1).toBeCloseTo(50);
    expect(line.y1).toBeCloseTo(0);
    expect(line.x2).toBeCloseTo(0);
    expect(line.y2).toBeGreaterThan(50);
    expect(line.y2).toBeLessThan(56);
  });

  it("get a line to their slice when they leave it", () => {
    const crowded = pieSlices([41.5, 24.5, 12, 9.5, 6, 3.5, 2, 1]);
    expect(crowded.map((slice) => slice.hasLeader)).toEqual([
      ...[false, false, false, false],
      ...[true, true, true, true],
    ]);
  });

  it.each([
    [[93, 1, 1, 1, 1, 1, 1, 1]],
    [[1, 1, 1, 1, 1, 1, 1, 93]],
    [[0.5, 99, 0.5]],
    [[50, 1, 1, 1, 1, 1, 1, 44]],
    [[12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5]],
    [[98, 2]],
  ])("never touch each other, and keep their order: %j", (values) => {
    const slices = pieSlices(values);
    for (const [i, slice] of slices.entries()) {
      for (const other of slices.slice(i + 1)) {
        expect(labelsTouch(slice, other), `${slice.text} / ${other.text}`).toBe(false);
        expect(other.labelAngle).toBeGreaterThan(slice.labelAngle);
      }
    }
  });
});

describe("a rendered pie chart", () => {
  const [two, four] = SAMPLE_VISUALS.map(({ visual }) => visual).filter(
    (visual) => visual.kind === "pie",
  );

  it("is one image, named for one pie or several, with the shares in a table", () => {
    const html = render(two!);
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html).toContain('role="img" aria-label="Pie charts: What one bakery sold');
    expect(render(pie([40, 60]))).toContain('aria-label="Pie chart: Figure"');
    expect(headings(html)).toEqual(["Category", "2010", "2020"]);
    expect(tableRows(html)).toEqual(
      two!.segments.map(({ label }, i) => [
        label,
        ...two!.charts.map((chart) => formatNumber(chart.values[i]!)),
      ]),
    );
  });

  it("names every slice by a letter that is also in the key", () => {
    const text = textOf(render(four!).split("<details")[0]!);
    for (const [i, { label }] of four!.segments.entries()) {
      expect(text).toContain(`${segmentLetter(i)} ${label}`);
      for (const { values } of four!.charts) {
        expect(text).toContain(`${segmentLetter(i)} ${formatNumber(values[i]!)}%`);
      }
    }
    expect(text).toContain("E 0% (no slice)");
    expect(text.match(/no slice/g)).toHaveLength(1);
  });

  it("tells the two repeated colours apart, with patterns of its own", () => {
    const visual = four!;
    const html = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(TaskOneVisual, { visual }),
        createElement(TaskOneVisual, { visual }),
      ),
    );
    const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map(([, id]) => id!);
    expect(ids).toHaveLength(4); // segments 7 and 8, twice
    expect(new Set(ids).size).toBe(4);
    const used = new Set([...html.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id!));
    expect([...used].sort()).toEqual([...ids].sort());
  });
});

describe("a rendered table", () => {
  it("is the visual itself: one table, with its unit and headers", () => {
    const html = render(
      table(
        ["2010", "2020"],
        [
          [1200, 1.5],
          ["closed", -3],
        ],
        "visits",
      ),
    );
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).not.toContain("<details");
    expect(html).not.toContain('role="img"');
    expect(html).toMatch(/<caption[^>]*>visits<\/caption>/);
    expect(headings(html)).toEqual(["Row", "2010", "2020"]);
    expect(html.match(/scope="row"/g)).toHaveLength(2);
    expect(tableRows(html)).toEqual([
      ["Row 0", "1,200", "1.5"],
      ["Row 1", "closed", "-3"],
    ]);
    expect(render(table(["2010"], [[1], [2]]))).not.toContain("<caption");
  });

  it("lines up columns with figures on the right, and columns of words on the left", () => {
    const visual = table(
      ["Mixed", "Words"],
      [
        ["closed", "steel"],
        [4, "wool"],
      ],
    );
    const data: FigureTableData = { rowHeader: "Row", columns: visual.columns, rows: visual.rows };
    expect([isNumeric(data, 0), isNumeric(data, 1)]).toEqual([true, false]);
    const html = render(visual);
    const classOf = (text: string) =>
      html.match(new RegExp(`class="([^"]*)"[^>]*>${text}<`))![1]!.split(" ");
    expect(classOf("Mixed")).toContain("text-right");
    expect(classOf("closed")).toContain("text-right");
    expect(classOf("Words")).toContain("text-left");
    expect(classOf("steel")).toContain("text-left");
  });

  it("is a keyboard stop only when it is wider than a phone", () => {
    const [small, large] = SAMPLE_VISUALS.map(({ visual }) => visual).filter(
      (visual) => visual.kind === "table",
    );
    expect(render(small!)).not.toContain("tabindex");
    expect(render(small!)).not.toContain("Scroll sideways");
    const html = render(large!);
    expect(html).toMatch(/tabindex="0"/);
    expect(html).toContain('role="group" aria-label="Table: Ten invented towns');
    expect(html).toContain("(scrolls sideways)");
    expect(html).toContain("sticky left-0");
    expect(textOf(html)).toContain("Scroll sideways to see every column.");
  });
});

describe("a rendered process", () => {
  it("is an ordered list of its stages, with an arrow between each two", () => {
    const html = render(process(["Collect", "Sort", "Melt"]));
    const items = html
      .split("<li")
      .slice(1)
      .map((item) => textOf(`<li${item}`));
    expect(html).toMatch(/<ol role="list"/);
    expect(items).toEqual(["Stage 1. Collect", "Stage 2. Sort", "Stage 3. Melt"]);
    expect(html.match(/lucide-arrow-down/g)).toHaveLength(2);
    expect(html).not.toContain("Then back to");
    expect(html).not.toMatch(/<p[^>]*><\/p>/); // a stage without a description
    expect(html).not.toContain("<details");
    expect(html).not.toContain('role="img"');
  });

  it("says in words that a cycle starts again", () => {
    const html = render(process(["Borrow", "Return", "Shelve"], true));
    expect(textOf(html)).toContain("Stage 3. Shelve Then back to stage 1: Borrow");
    expect(html.match(/Then back to/g)).toHaveLength(1);
  });
});

describe("maps", () => {
  const { visual } = SAMPLE_VISUALS.find(({ visual }) => visual.kind === "map")!;

  it("are one image with every label on it, and a table that says where things are", () => {
    const html = render(visual);
    expect(html).toContain('role="img" aria-label="Maps: Farmland before and after');
    expect(html.match(/data-slot="map-label"/g)).toHaveLength(11);
    if (visual.kind !== "map") throw new Error(visual.kind);
    const table = mapTable(visual);
    expect(table.columns).toEqual(["2005", "2025"]);
    expect(table.rows.map(({ label, values }) => [label, ...values])).toEqual([
      ["River", "west, from north to south", "west, from north to south"],
      ["Old lane", "east, from north to south", "east, from north to south"],
      ["Orchard", "north", "centre (smaller)"],
      ["Pasture", "south", "south"],
      ["Farm shop", "not there", "north"],
      ["Car park", "not there", "north"],
      ["Bypass", "not there", "centre, from west to east"],
    ]);
  });
});

describe("the samples and the authored prompts", () => {
  let authored: { id: string; visual: TaskOneVisualData }[];

  beforeAll(async () => {
    const { writingPrompts } = await loadPublishedContent();
    authored = writingPrompts.flatMap((prompt) =>
      prompt.task_type === "task_1" ? [{ id: prompt.id, visual: prompt.visual }] : [],
    );
  });

  /** The figures a visual's table must hold, or the words its list must. */
  function expectAllData(visual: TaskOneVisualData, id: string) {
    const html = render(visual);
    expect(html, id).toContain(`<p class="sr-only">`);
    if (visual.kind === "process") {
      const text = textOf(html);
      let from = 0;
      for (const [i, { label, description }] of visual.stages.entries()) {
        const at = text.indexOf(`Stage ${i + 1}. ${label}${description ? ` ${description}` : ""}`);
        expect(at, `${id}: ${label}`).toBeGreaterThan(from);
        from = at;
      }
      expect(html.match(/<li/g)).toHaveLength(visual.stages.length);
      return;
    }
    const expected =
      visual.kind === "table"
        ? visual.rows.map((row) => [
            row.label,
            ...row.values.map((value) => (typeof value === "number" ? formatNumber(value) : value)),
          ])
        : visual.kind === "map"
          ? mapTable(visual).rows.map(({ label, values }) => [label, ...values])
          : visual.kind === "pie"
            ? visual.segments.map(({ label }, i) => [
                label,
                ...visual.charts.map((chart) => formatNumber(chart.values[i]!)),
              ])
            : visual.category_axis.categories.map((label, i) => [
                label,
                ...visual.series.map((series) => formatNumber(series.values[i]!)),
              ]);
    expect(tableRows(html), id).toEqual(expected);
  }

  it.each(SAMPLE_VISUALS)("the sample “$name” is valid and shows all its data", (sample) => {
    expect(taskOneVisualSchema.safeParse(sample.visual).error?.issues ?? []).toEqual([]);
    expectAllData(sample.visual, sample.name);
  });

  it("every Task 1 prompt shows all its data", () => {
    expect(authored.length).toBeGreaterThanOrEqual(8);
    expect(new Set(authored.map(({ visual }) => visual.kind)).size).toBe(6);
    for (const { id, visual } of authored) expectAllData(visual, id);
  });

  it("no authored table has to scroll on a phone", () => {
    for (const { id, visual } of authored) {
      if (visual.kind !== "table") continue;
      const data = { rowHeader: visual.row_header, columns: visual.columns, rows: visual.rows };
      expect(tableMinWidth(data), id).toBeLessThanOrEqual(OPEN_TABLE_REM);
    }
  });
});
