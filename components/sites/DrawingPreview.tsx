"use client";

import L from "leaflet";
import { MapContainer } from "react-leaflet";
import DrawnShapes, { BOUNDARY } from "@/components/graves/DrawnShapes";
import MapLayers from "@/components/graves/MapLayers";
import { useShapeName } from "@/components/graves/useShapeName";
import { boxCorners, type Drawing } from "@/lib/graves/drawing";

/** A drawing as it would become; what changed stands out, and the old boundary stays in grey. */
export default function DrawingPreview({ before, after, changed }: { before: Drawing; after: Drawing; changed: string[] }) {
  const nameOf = useShapeName();
  const points = [after, before].flatMap(({ boundary, shapes }) => [...boundary, ...shapes.flatMap((shape) => (shape.kind === "path" ? shape.points : boxCorners(shape)))]);
  if (!points.length) return null;
  const moved = JSON.stringify(before.boundary) !== JSON.stringify(after.boundary);
  return (
    <MapContainer bounds={L.latLngBounds(points)} boundsOptions={{ padding: [24, 24], maxZoom: 20 }} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      {moved && <DrawnShapes drawing={{ boundary: before.boundary, shapes: [] }} nameOf={nameOf} silent boundaryColor="#a8a29e" />}
      <DrawnShapes drawing={after} nameOf={nameOf} marked={new Set(changed)} boundaryColor={BOUNDARY} />
    </MapContainer>
  );
}
