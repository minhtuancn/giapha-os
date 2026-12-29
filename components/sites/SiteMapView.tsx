"use client";

import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polygon, Tooltip, useMap } from "react-leaflet";
import DrawnShapes, { DrawnBox } from "@/components/graves/DrawnShapes";
import MapLayers from "@/components/graves/MapLayers";
import { useShapeName } from "@/components/graves/useShapeName";
import type { Placed } from "@/lib/graves/drawing";
import type { Corner } from "@/lib/graves/plan";
import type { Site } from "@/lib/sites/values";

const HANOI: Corner = [21.0285, 105.8542];

export interface Dot {
  id: string;
  label: string;
  color: string;
  at: Corner;
  tomb: Omit<Placed, "at"> | null;
}

/** Where a photo was taken. */
export interface PhotoSpot {
  id: string;
  label: string;
  at: Corner;
}

const CAMERA = L.divIcon({
  className: "",
  html: '<svg width="34" height="34" viewBox="0 0 34 34" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))"><circle cx="17" cy="17" r="15" fill="#fff" stroke="#0f766e" stroke-width="2.5"/><path d="M9 13.5h3.6l1.7-2.5h5.4l1.7 2.5H25a1 1 0 0 1 1 1V23a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-8.500a1 1 0 0 1 1-1Z" fill="#0f766e"/><circle cx="17" cy="18.500" r="3.400" fill="#fff"/></svg>',
  iconSize: [34, 34],
  iconAnchor: [17, 40],
});

/** The part of one family. */
export interface ColoredArea {
  id: string;
  label: string;
  color: string;
  boundary: Corner[];
}

function Follow({ dots, selectedId }: { dots: Dot[]; selectedId: string | null }) {
  const map = useMap();
  useEffect(() => {
    const dot = dots.find(({ id }) => id === selectedId);
    if (dot) map.setView(dot.at, Math.max(map.getZoom(), 19), { animate: false });
  }, [map, dots, selectedId]);
  return null;
}

export default function SiteMapView({ site, areas, dots, photos, selectedId, onSelect, onPhoto }: { site: Site; areas: ColoredArea[]; dots: Dot[]; photos: PhotoSpot[]; selectedId: string | null; onSelect: (id: string) => void; onPhoto: (id: string) => void }) {
  const middle: Corner | null = site.lat !== null && site.lng !== null ? [site.lat, site.lng] : null;
  const nameOf = useShapeName();
  const drawn = site.drawing.flatMap((shape) => (shape.kind === "path" ? shape.points : [shape.at]));
  const points = [...site.boundary, ...drawn, ...areas.flatMap(({ boundary }) => boundary), ...dots.map(({ at }) => at), ...photos.map(({ at }) => at)];
  // With nothing drawn yet there is only the pin to look at.
  const view = points.length > 1 ? { bounds: L.latLngBounds(middle ? [...points, middle] : points), boundsOptions: { padding: [32, 32] as [number, number], maxZoom: 19 } } : { center: points[0] ?? middle ?? HANOI, zoom: points.length || middle ? 18 : 11 };
  return (
    <MapContainer {...view} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      <Follow dots={dots} selectedId={selectedId} />
      <DrawnShapes drawing={{ boundary: site.boundary, shapes: site.drawing }} nameOf={nameOf} />
      {areas.map(({ id, label, color, boundary }) => (
        <Polygon key={id} positions={boundary} pathOptions={{ color, weight: 2, fillOpacity: 0.15 }}>
          <Tooltip sticky>{label}</Tooltip>
        </Polygon>
      ))}
      {dots.map(({ id, at, tomb, color }) => tomb && <DrawnBox key={`tomb-${id}`} box={{ ...tomb, at }} color={color} fill={0.6} chosen={id === selectedId} />)}
      {middle && dots.length === 0 && <Marker position={middle} interactive={false} icon={L.divIcon({ className: "", html: '<span style="display:block;width:18px;height:18px;border-radius:9px;background:#0f766e;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"></span>', iconSize: [18, 18] })} />}
      {photos.map(({ id, label, at }) => (
        <Marker key={`photo-${id}`} position={at} icon={CAMERA} title={label} alt={label} eventHandlers={{ click: () => onPhoto(id) }} />
      ))}
      {dots.map(({ id, label, color, at }) => (
        <CircleMarker
          key={id}
          center={at}
          radius={id === selectedId ? 11 : 7}
          pathOptions={{ color: "#ffffff", weight: id === selectedId ? 4 : 2, fillColor: color, fillOpacity: 1 }}
          eventHandlers={{ click: () => onSelect(id) }}
        >
          <Tooltip key={String(id === selectedId)} permanent={id === selectedId}>
            {label}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
