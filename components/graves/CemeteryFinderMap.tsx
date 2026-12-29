"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Tooltip, useMap } from "react-leaflet";
import type { ListedCemetery } from "@/lib/places/cemeteries";
import type { Coordinates } from "@/lib/places/coordinates";
import MapLayers from "./MapLayers";

function Show({ places, origin }: { places: ListedCemetery[]; origin: Coordinates | null }) {
  const map = useMap();
  useEffect(() => {
    const all = [...places, ...(origin ? [origin] : [])].map(({ lat, lng }): [number, number] => [lat, lng]);
    if (all.length) map.fitBounds(L.latLngBounds(all), { padding: [32, 32], maxZoom: 15, animate: false });
  }, [map, places, origin]);
  return null;
}

/** The cemeteries that were found, numbered as in the list. */
export default function CemeteryFinderMap({ places, origin, onSelect }: { places: ListedCemetery[]; origin: Coordinates | null; onSelect: (index: number) => void }) {
  return (
    <MapContainer center={[16.2, 107]} zoom={5} className="z-0 h-full w-full">
      <MapLayers />
      <Show places={places} origin={origin} />
      {origin && <CircleMarker center={[origin.lat, origin.lng]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: "#0d9488", fillOpacity: 1 }} />}
      {places.map((place, index) => (
        <CircleMarker
          key={`${place.name} ${place.lat}`}
          center={[place.lat, place.lng]}
          radius={12}
          pathOptions={{ color: "#fff", weight: 2, fillColor: place.kind === "martyrs" ? "#be123c" : "#b45309", fillOpacity: place.approximate ? 0.45 : 0.95 }}
          eventHandlers={{ click: () => onSelect(index) }}
        >
          <Tooltip>{`${index + 1}. ${place.name}`}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
