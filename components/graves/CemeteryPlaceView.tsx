"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polygon, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { boundaryCenter, type Corner } from "@/lib/graves/plan";
import MapLayers from "./MapLayers";

const HANOI: Corner = [21.0285, 105.8542];

const PIN = L.divIcon({
  className: "",
  html: '<svg width="36" height="36" viewBox="0 0 30 30" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))"><path d="M15 28C9 20 5 16 5 11a10 10 0 0 1 20 0c0 5-4 9-10 17Z" fill="#0f766e" stroke="#fff" stroke-width="2"/><circle cx="15" cy="11" r="3.6" fill="#fff"/></svg>',
  iconSize: [36, 36],
  iconAnchor: [18, 34],
});

interface PlaceViewProps {
  pin: Corner | null;
  /** Where to look while there is no pin yet. */
  center?: Corner | null;
  boundary: Corner[];
  graves: Array<{ id: string; name: string; at: Corner }>;
  /** While drawing, the boundary stays open and every tap adds a corner. */
  drawing: boolean;
  onTap: ((at: Corner) => void) | null;
}

function Taps({ onTap }: { onTap: PlaceViewProps["onTap"] }) {
  const map = useMapEvents({ click: ({ latlng }) => onTap?.([latlng.lat, latlng.lng]) });
  const active = onTap !== null;
  useEffect(() => {
    map.getContainer().style.cursor = active ? "crosshair" : "";
  }, [map, active]);
  return null;
}

/** Shows the whole cemetery whenever it was changed, but never moves while someone draws. */
function Fit({ pin, boundary, still }: { pin: Corner | null; boundary: Corner[]; still: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (still) return;
    if (boundary.length >= 3) map.fitBounds(L.latLngBounds(boundary), { padding: [32, 32], maxZoom: 19, animate: false });
    else if (pin) map.setView(pin, Math.max(map.getZoom(), 17));
  }, [map, pin, boundary, still]);
  return null;
}

export default function CemeteryPlaceView({ pin, center, boundary, graves, drawing, onTap }: PlaceViewProps) {
  const known = pin ?? center ?? boundaryCenter(boundary) ?? graves[0]?.at;
  return (
    <MapContainer center={known ?? HANOI} zoom={known ? 17 : 11} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      <Taps onTap={onTap} />
      <Fit pin={pin} boundary={boundary} still={onTap !== null} />
      {drawing ? (
        <>
          <Polyline positions={boundary} pathOptions={{ color: "#f59e0b", weight: 3 }} interactive={false} />
          {boundary.map((corner, index) => (
            <CircleMarker key={index} center={corner} radius={7} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#d97706", fillOpacity: 1 }} interactive={false} />
          ))}
        </>
      ) : (
        boundary.length >= 3 && <Polygon positions={boundary} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.15 }} interactive={false} />
      )}
      {graves.map(({ id, name, at }) => (
        <CircleMarker key={id} center={at} radius={6} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#0d9488", fillOpacity: 1 }}>
          <Tooltip>{name}</Tooltip>
        </CircleMarker>
      ))}
      {pin && <Marker position={pin} icon={PIN} interactive={false} />}
    </MapContainer>
  );
}
