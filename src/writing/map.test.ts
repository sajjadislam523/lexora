import { describe, expect, it } from "vitest";

import { labelBox, labelFits, overlap, positionOf, type MapShape } from "./map";
import { taskOneVisualSchema } from "./schema/content";

const shape = (over: Partial<MapShape> = {}): MapShape => ({
  label: "School",
  label_at: "middle",
  x: 0,
  y: 0,
  w: 4,
  h: 2,
  ...over,
});

describe("a label on a map", () => {
  it("fits when its longest word and its lines do", () => {
    expect(labelFits(shape())).toBe(true);
    expect(labelFits(shape({ w: 2.5 }))).toBe(false);
    expect(labelFits(shape({ label: "Sports centre", w: 3, h: 2 }))).toBe(true);
    expect(labelFits(shape({ label: "Sports centre", w: 3, h: 1.5 }))).toBe(false);
  });

  it("sits in the middle, or at an end of the longer side only", () => {
    expect(labelBox(shape({ w: 9 }))).toEqual({ x: 3, y: 0.5, w: 3, h: 1 });
    expect(labelBox(shape({ w: 9, label_at: "start" }))).toEqual({ x: 0, y: 0.5, w: 3, h: 1 });
    expect(labelBox(shape({ w: 3, h: 10, label_at: "end" }))).toEqual({ x: 0, y: 9, w: 3, h: 1 });
  });
});

describe("where a feature is", () => {
  it.each([
    [{ x: 0, y: 0, w: 4, h: 3 }, "north-west"],
    [{ x: 6, y: 5, w: 4, h: 2 }, "centre"],
    [{ x: 12, y: 5, w: 4, h: 2 }, "east"],
    [{ x: 6, y: 9, w: 4, h: 3 }, "south"],
    [{ x: 0, y: 5.5, w: 16, h: 1 }, "centre, from west to east"],
    [{ x: 14, y: 0, w: 2, h: 12 }, "east, from north to south"],
    // Three quarters of the map counts as going across it; less doesn't.
    [{ x: 2, y: 9, w: 12, h: 3 }, "south, from west to east"],
    [{ x: 2.5, y: 9, w: 11, h: 3 }, "south"],
  ])("%j is %s", (rect, words) => {
    expect(positionOf(rect)).toBe(words);
  });

  it("features that only touch don't overlap", () => {
    expect(overlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
    expect(overlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 1.5, y: 1.5, w: 2, h: 2 })).toBe(true);
  });
});

describe("the map format", () => {
  type Feature = Record<string, unknown>;
  const f = (kind: string, label: string, x: number, y: number, w: number, h: number) => ({
    ...{ kind, label, x, y, w, h },
  });
  const plain = () => [
    f("building", "School", 0, 0, 4, 2),
    f("green", "Park", 6, 0, 4, 2),
    f("road", "High Street", 0, 4, 16, 1),
  ];
  const issues = (features: Feature[], labels = ["1990", "2020"]) => {
    const maps = [features, plain()].map((list, i) => ({ label: labels[i], features: list }));
    const visual = { kind: "map", title: "T", text_alternative: "Summary.", maps };
    const parsed = taskOneVisualSchema.safeParse(visual);
    return parsed.error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];
  };

  it("accepts a map, and a road over water or another road", () => {
    expect(issues(plain())).toEqual([]);
    expect(
      issues([
        ...plain(),
        f("water", "River", 12, 0, 3, 12),
        { ...f("road", "Mill Lane", 1, 3, 2, 9), label_at: "end" },
      ]),
    ).toEqual([]);
  });

  it.each([
    ["off the map", f("building", "Shop", 14, 8, 4, 2), "runs off the 16 by 12 map"],
    ["too small for its name", f("building", "Library", 0, 8, 2, 2), "doesn't fit in 2 by 2"],
    ["on another feature", f("building", "Shop", 3, 1, 4, 2), 'overlaps "School"'],
    ["under a road", f("building", "Shop", 0, 3, 4, 3), 'overlaps "High Street"'],
    ["a road over a label", f("water", "Lake", 6, 2.5, 4, 4), "cross over a label"],
    ["off the grid", f("building", "Shop", 0.3, 8, 4, 2), "whole or half unit"],
  ])("refuses a feature %s", (_, feature, message) => {
    expect(issues([...plain(), feature]).join("\n")).toContain(message);
  });

  it("refuses one name spelt two ways", () => {
    const [, park, road] = plain();
    const spelt = [{ ...f("building", "school", 0, 0, 4, 2) }, park!, road!];
    expect(issues(spelt)).toEqual(['maps: "School" is also written "school"']);
  });

  it("refuses two maps with the same name", () => {
    expect(issues(plain(), ["2020", "2020"])).toHaveLength(1);
  });
});
