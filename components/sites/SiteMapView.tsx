"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polygon, Tooltip, useMap } from "react-leaflet";
import MapLayers from "@/components/graves/MapLayers";
import type { Corner } from "@/lib/graves/plan";
import type { Site } from "@/lib/sites/values";

const HANOI: Corner = [21.0285, 105.8542];

export interface Dot {
  id: string;
  label: string;
  color: string;
  at: Corner;
}

function Follow({ dots, selectedId }: { dots: Dot[]; selectedId: string | null }) {
  const map = useMap();
  useEffect(() => {
    const dot = dots.find(({ id }) => id === selectedId);
    if (dot) map.setView(dot.at, Math.max(map.getZoom(), 19), { animate: false });
  }, [map, dots, selectedId]);
  return null;
}

export default function SiteMapView({ site, dots, selectedId, onSelect }: { site: Site; dots: Dot[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const middle: Corner | null = site.lat !== null && site.lng !== null ? [site.lat, site.lng] : null;
  const points = [...site.boundary, ...dots.map(({ at }) => at)];
  // With nothing drawn yet there is only the pin to look at.
  const view = points.length > 1 ? { bounds: L.latLngBounds(middle ? [...points, middle] : points), boundsOptions: { padding: [32, 32] as [number, number], maxZoom: 19 } } : { center: points[0] ?? middle ?? HANOI, zoom: points.length || middle ? 18 : 11 };
  return (
    <MapContainer {...view} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      <Follow dots={dots} selectedId={selectedId} />
      {site.boundary.length >= 3 && <Polygon positions={site.boundary} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.12 }} interactive={false} />}
      {middle && dots.length === 0 && <Marker position={middle} interactive={false} icon={L.divIcon({ className: "", html: '<span style="display:block;width:18px;height:18px;border-radius:9px;background:#0f766e;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"></span>', iconSize: [18, 18] })} />}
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
