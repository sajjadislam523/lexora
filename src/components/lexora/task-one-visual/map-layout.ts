/** What a map's table says: where each feature is on each map, in words. Pure. */
import { positionOf } from "@/writing/map";
import type { MapData } from "@/writing/schema/content";

import type { FigureTableData } from "./table-layout";

/** A change of size smaller than this share isn't worth a word. */
const SAME_SIZE = 0.1;

export function mapTable({ maps }: MapData): FigureTableData {
  const labels = [...new Set(maps.flatMap((map) => map.features.map((f) => f.label)))];
  const named = (map: MapData["maps"][number], label: string) =>
    map.features.filter((feature) => feature.label === label);
  const area = (features: { w: number; h: number }[]) =>
    features.reduce((sum, { w, h }) => sum + w * h, 0);
  return {
    caption: "Where each feature is. North is at the top.",
    rowHeader: "Feature",
    columns: maps.map((map) => map.label),
    rows: labels.map((label) => {
      const before = area(named(maps[0]!, label));
      return {
        label,
        values: maps.map((map, i) => {
          const features = named(map, label);
          if (features.length === 0) return "not there";
          const where = [...new Set(features.map(positionOf))].join("; ");
          const change = i > 0 && before > 0 ? area(features) / before - 1 : 0;
          if (Math.abs(change) < SAME_SIZE) return where;
          return `${where} (${change > 0 ? "larger" : "smaller"})`;
        }),
      };
    }),
  };
}
