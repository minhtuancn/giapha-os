"use client";

import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Drawing, Placed } from "@/lib/graves/drawing";
import { boundaryCenter, type Corner } from "@/lib/graves/plan";
import DrawnShapes, { DrawnBox } from "./DrawnShapes";
import MapLayers from "./MapLayers";
import { useShapeName } from "./useShapeName";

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
  drawing: Drawing;
  /** What others drew around it. */
  backdrop?: Drawing | null;
  graves: Array<{ id: string; name: string; at: Corner; tomb?: Omit<Placed, "at"> | null }>;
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

/** Shows the whole cemetery whenever it was changed, but never moves while someone taps. */
function Fit({ pin, boundary, still }: { pin: Corner | null; boundary: Corner[]; still: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (still) return;
    if (boundary.length >= 3) map.fitBounds(L.latLngBounds(boundary), { padding: [32, 32], maxZoom: 19, animate: false });
    else if (pin) map.setView(pin, Math.max(map.getZoom(), 17));
  }, [map, pin, boundary, still]);
  return null;
}

export default function CemeteryPlaceView({ pin, center, drawing, backdrop, graves, onTap }: PlaceViewProps) {
  const nameOf = useShapeName();
  const { boundary } = drawing;
  const known = pin ?? center ?? boundaryCenter(boundary) ?? graves[0]?.at;
  return (
    <MapContainer center={known ?? HANOI} zoom={known ? 17 : 11} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      <Taps onTap={onTap} />
      <Fit pin={pin} boundary={boundary} still={onTap !== null} />
      {backdrop && <DrawnShapes drawing={backdrop} nameOf={nameOf} silent boundaryColor="#a8a29e" />}
      <DrawnShapes drawing={drawing} nameOf={nameOf} silent={onTap !== null} />
      {graves.map(({ id, at, tomb }) => tomb && <DrawnBox key={id} box={{ ...tomb, at }} color="#0d9488" fill={0.6} />)}
      {graves.map(({ id, name, at }) => (
        <CircleMarker key={id} center={at} radius={6} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#0d9488", fillOpacity: 1 }}>
          <Tooltip>{name}</Tooltip>
        </CircleMarker>
      ))}
      {pin && <Marker position={pin} icon={PIN} interactive={false} />}
    </MapContainer>
  );
}
