"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { CircleMarker, MapContainer, Marker, Polygon, Popup, useMap } from "react-leaflet";
import { directionsUrl } from "@/lib/graves/format";
import type { CemeterySummary } from "@/lib/graves/overview";
import type { LocatedGrave } from "./CemeteryMap";
import MapLayers from "./MapLayers";

const NO_CEMETERIES: CemeterySummary[] = [];
const HANOI: [number, number] = [21.0285, 105.8542];

/** A small headstone: amber when the grave waits for care, teal otherwise. */
function markerIcon(careDue: boolean, selected: boolean): L.DivIcon {
  const size = selected ? 40 : 30;
  const color = careDue ? "#d97706" : "#0d9488";
  return L.divIcon({
    className: "",
    html: `<svg width="${size}" height="${size}" viewBox="0 0 30 30" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))"><path d="M7 26V11a8 8 0 0 1 16 0v15Z" fill="${color}" stroke="#fff" stroke-width="2"/><path d="M4 27h22" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="15" cy="13" r="3" fill="#fff"/></svg>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 3],
    popupAnchor: [0, -size + 6],
  });
}

function MoveTo({ graves, cemeteries, selectedId }: { graves: LocatedGrave[]; cemeteries: CemeterySummary[]; selectedId: string | null }) {
  const map = useMap();
  useEffect(() => {
    const selected = graves.find(({ id }) => id === selectedId);
    if (selected) map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 17), { duration: 0.8 });
    const places = [
      ...graves.map(({ lat, lng }): [number, number] => [lat, lng]),
      ...cemeteries.flatMap(({ lat, lng, boundary }) => (boundary.length ? boundary : lat != null && lng != null ? [[lat, lng] as [number, number]] : [])),
    ];
    if (!selected && places.length > 0) map.fitBounds(L.latLngBounds(places), { padding: [48, 48], maxZoom: 16 });
  }, [map, graves, cemeteries, selectedId]);
  return null;
}

interface CemeteryMapViewProps {
  graves: LocatedGrave[];
  cemeteries?: CemeterySummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function CemeteryMapView({ graves, cemeteries = NO_CEMETERIES, selectedId, onSelect }: CemeteryMapViewProps) {
  const t = useTranslations("graves");
  const tCare = useTranslations("graveCare");
  const markers = useRef(new Map<string, L.Marker>());
  const center = useMemo<[number, number]>(() => (graves[0] ? [graves[0].lat, graves[0].lng] : HANOI), [graves]);

  useEffect(() => {
    if (selectedId) markers.current.get(selectedId)?.openPopup();
  }, [selectedId]);

  return (
    <MapContainer center={center} zoom={13} className="z-0 h-full w-full">
      <MapLayers />
      {cemeteries.map(({ id, name, boundary, lat, lng }) => {
        const label = (
          <Popup>
            <p className="font-serif text-base font-bold">{name}</p>
            <Link href={`/dashboard/cemeteries/${id}`}>{tCare("openPlan")}</Link>
          </Popup>
        );
        if (boundary.length >= 3)
          return (
            <Polygon key={id} positions={boundary} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.12 }}>
              {label}
            </Polygon>
          );
        return (
          lat != null && lng != null && (
            <CircleMarker key={id} center={[lat, lng]} radius={14} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.25 }}>
              {label}
            </CircleMarker>
          )
        );
      })}
      <MoveTo graves={graves} cemeteries={cemeteries} selectedId={selectedId} />
      {graves.map((grave) => (
        <Marker
          key={grave.id}
          position={[grave.lat, grave.lng]}
          icon={markerIcon(grave.careDue, grave.id === selectedId)}
          title={grave.name}
          eventHandlers={{ click: () => onSelect(grave.id) }}
          ref={(marker) => {
            if (marker) markers.current.set(grave.id, marker);
            else markers.current.delete(grave.id);
          }}
        >
          <Popup>
            <div className="min-w-44 space-y-1 text-sm">
              <p className="font-serif text-base font-bold text-stone-900 dark:text-stone-100">{grave.name}</p>
              {grave.cemetery && <p className="text-xs text-stone-600 dark:text-stone-300">{grave.cemetery}</p>}
              {grave.anniversary && <p className="text-xs text-stone-600 dark:text-stone-300">{tCare("anniversaryOn", { date: grave.anniversary.label })}</p>}
              {grave.careDue && <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{t("needsMaintenance")}</p>}
              <p className="flex gap-4 pt-1 font-semibold">
                <Link href={`/dashboard/graves/${grave.id}`}>{tCare("openRecord")}</Link>
                <a href={directionsUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer">{tCare("directions")}</a>
              </p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
