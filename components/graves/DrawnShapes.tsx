"use client";

import { useState } from "react";
import { Polygon, Polyline, Tooltip, useMapEvents } from "react-leaflet";
import { boxCorners, type Drawing, type Placed, type Shape } from "@/lib/graves/drawing";

const COLORS = { gate: "#e11d48", area: "#7c3aed", single: "#44403c", double: "#44403c", building: "#2563eb" } as const;
/** From here on, names are written beside what is drawn. */
const NAMES_FROM = 18;

/** Metres on the ground that one pixel of the map shows. */
export function useScale(): { zoom: number; metres: number } {
  const read = () => {
    const zoom = map.getZoom();
    return { zoom, metres: (156_543.03 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / 2 ** zoom };
  };
  const map = useMapEvents({ zoomend: () => setScale(read()) });
  const [scale, setScale] = useState(read);
  return scale;
}

/** A box on the ground, with a thick line along its front. */
export function DrawnBox({ box, color, fill = 0.3, chosen = false, name, always = false, onPick }: { box: Placed; color: string; fill?: number; chosen?: boolean; name?: string; always?: boolean; onPick?: () => void }) {
  const corners = boxCorners(box);
  const live = Boolean(onPick || name);
  return (
    <>
      <Polygon
        key={String(live)}
        positions={corners}
        interactive={live}
        bubblingMouseEvents={false}
        pathOptions={{ color: chosen ? "#f59e0b" : color, weight: chosen ? 4 : 2, fillColor: color, fillOpacity: fill }}
        eventHandlers={{ click: () => onPick?.() }}
      >
        {name && (
          <Tooltip key={String(always)} permanent={always} direction="center">
            {name}
          </Tooltip>
        )}
      </Polygon>
      <Polyline positions={corners.slice(0, 2)} interactive={false} pathOptions={{ color: "#ffffff", weight: 3 }} />
    </>
  );
}

interface DrawnShapesProps {
  drawing: Drawing;
  /** What kind of thing it is, for whatever has no name. */
  nameOf: (shape: Shape) => string;
  chosenId?: string | null;
  /** Stands out from the rest, as what someone changed. */
  marked?: ReadonlySet<string>;
  onPick?: (id: string) => void;
  /** Nothing on the map answers, so that taps reach the ground. */
  silent?: boolean;
  boundaryColor?: string;
}

export const BOUNDARY = "#f59e0b";

/** The boundary, paths, gates, areas, tombs and buildings of a cemetery, true to size. */
export default function DrawnShapes({ drawing: { boundary, shapes }, nameOf, chosenId, marked, onPick, silent = false, boundaryColor = BOUNDARY }: DrawnShapesProps) {
  const { zoom, metres } = useScale();
  return (
    <>
      {boundary.length >= 3 && <Polygon positions={boundary} interactive={false} pathOptions={{ color: boundaryColor, weight: 3, fillOpacity: 0.1 }} />}
      {shapes.map((shape) => {
        const chosen = shape.id === chosenId || Boolean(marked?.has(shape.id));
        const pick = onPick && !silent ? () => onPick(shape.id) : undefined;
        const name = silent ? undefined : nameOf(shape);
        if (shape.kind !== "path")
          return <DrawnBox key={shape.id} box={shape} color={COLORS[shape.kind]} chosen={chosen} name={name} always={Boolean(shape.label) && zoom >= NAMES_FROM} onPick={pick} />;
        const weight = Math.max(3, shape.width / metres);
        return (
          <Polyline
            key={`${shape.id}-${silent}`}
            positions={shape.points}
            interactive={!silent}
            bubblingMouseEvents={false}
            pathOptions={{ color: chosen ? BOUNDARY : "#fafaf9", weight, opacity: 0.75, lineCap: "butt" }}
            eventHandlers={{ click: () => pick?.() }}
          >
            {name && (
              <Tooltip key={String(zoom >= NAMES_FROM)} permanent={Boolean(shape.label) && zoom >= NAMES_FROM} direction="center">
                {name}
              </Tooltip>
            )}
          </Polyline>
        );
      })}
    </>
  );
}
