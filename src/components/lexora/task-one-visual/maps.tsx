import { ArrowUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { labelBox } from "@/writing/map";
import type { MapData } from "@/writing/schema/content";
import { MAP_GRID, type MapFeatureKind } from "@/writing/schema/vocabulary";

type Feature = MapData["maps"][number]["features"][number];

/** Areas first, then roads over them, so a road crosses water as a bridge. */
const AREA_STYLE: Record<Exclude<MapFeatureKind, "road">, string> = {
  building: "border border-input bg-card",
  green: "border border-input bg-map-green",
  water: "border border-input bg-map-water",
  open: "border border-dashed border-input bg-background",
};

const percent = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => ({
  left: `${(x / MAP_GRID.width) * 100}%`,
  top: `${(y / MAP_GRID.height) * 100}%`,
  width: `${(w / MAP_GRID.width) * 100}%`,
  height: `${(h / MAP_GRID.height) * 100}%`,
});

function MapDrawing({ features }: { features: Feature[] }) {
  const roads = features.filter((feature) => feature.kind === "road");
  return (
    <div className="relative aspect-4/3 w-full overflow-hidden rounded-sm border border-input bg-background">
      {features.map((feature, i) =>
        feature.kind === "road" ? null : (
          <span
            key={i}
            className={cn("absolute", AREA_STYLE[feature.kind])}
            style={percent(feature)}
          />
        ),
      )}
      {/* Every road's edge, then every road's surface: where two meet, no edge crosses them. */}
      {roads.map((road, i) => (
        <span key={i} className="absolute ring-1 ring-input" style={percent(road)} />
      ))}
      {roads.map((road, i) => (
        <span key={i} className="absolute bg-map-road" style={percent(road)} />
      ))}
      {features.map((feature, i) => {
        // The feature's width and the text's height, so the text wraps as the content check says.
        const text = labelBox(feature);
        const across = feature.w >= feature.h && feature.label_at !== "middle";
        return (
          <span
            key={i}
            data-slot="map-label"
            className={cn(
              "absolute flex items-center type-micro text-foreground",
              !across
                ? "justify-center text-center"
                : feature.label_at === "start"
                  ? "justify-start pl-1"
                  : "justify-end pr-1 text-right",
            )}
            style={percent({ x: feature.x, w: feature.w, y: text.y, h: text.h })}
          >
            {feature.label}
          </span>
        );
      })}
    </div>
  );
}

/**
 * One place at two times, one map above the other. North is always at the top. Everything
 * is one image to a screen reader, because the table says where each feature is.
 */
export function Maps({ data, name }: { data: MapData; name: string }) {
  return (
    <div role="img" aria-label={name} className="space-y-6">
      {data.maps.map((map) => (
        <div key={map.label} className="space-y-2">
          <p className="flex items-center justify-between">
            <span className="type-label text-foreground">{map.label}</span>
            <span className="flex items-center gap-0.5 type-micro text-muted-foreground">
              <ArrowUp className="size-3.5" />N
            </span>
          </p>
          <MapDrawing features={map.features} />
        </div>
      ))}
    </div>
  );
}
