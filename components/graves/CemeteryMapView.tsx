"use client";

import L from "leaflet";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import { CircleMarker, MapContainer, Marker, Polygon, Popup, useMap } from "react-leaflet";
import PersonPhoto from "@/components/PersonPhoto";
import { directionsUrl } from "@/lib/graves/format";
import type { CemeterySummary } from "@/lib/graves/overview";
import { tombSize } from "@/lib/graves/tomb";
import type { LocatedGrave } from "./CemeteryMap";
import DrawnShapes, { DrawnBox } from "./DrawnShapes";
import MapLayers from "./MapLayers";
import { useShapeName } from "./useShapeName";

const NO_CEMETERIES: CemeterySummary[] = [];
const HANOI: [number, number] = [21.0285, 105.8542];

const FLAME = '<g><circle cx="23.5" cy="6.5" r="6" fill="#fff"/><path d="M23.5 1.8c.6 2 3.2 2.9 3.2 5.5a3.2 3.2 0 0 1-6.4 0c0-1.5.9-2.1 1.4-3 .3.7.6 1 1 1.2.6-1 .8-2 .8-3.7Z" fill="#ea580c"/></g>';

/** A small headstone, with a flame while incense burns. */
function markerIcon(color: string, selected: boolean, burning: boolean): L.DivIcon {
  const size = selected ? 40 : 30;
  return L.divIcon({
    className: "",
    html: `<svg width="${size}" height="${size}" viewBox="0 0 30 30" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))"><path d="M7 26V11a8 8 0 0 1 16 0v15Z" fill="${color}" stroke="#fff" stroke-width="2"/><path d="M4 27h22" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="15" cy="13" r="3" fill="#fff"/>${burning ? FLAME : ""}</svg>`,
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
    const cemetery = cemeteries.find(({ id }) => id === selectedId);
    if (cemetery?.lat != null && cemetery.lng != null) map.flyTo([cemetery.lat, cemetery.lng], Math.max(map.getZoom(), 16), { duration: 0.8 });
    const places = [
      ...graves.map(({ lat, lng }): [number, number] => [lat, lng]),
      ...cemeteries.flatMap(({ lat, lng, boundary }) => (boundary.length ? boundary : lat != null && lng != null ? [[lat, lng] as [number, number]] : [])),
    ];
    // At once: Leaflet's zoom animation fails when the page is left before it ends.
    if (!selected && !cemetery && places.length > 0) map.fitBounds(L.latLngBounds(places), { padding: [48, 48], maxZoom: 16, animate: false });
  }, [map, graves, cemeteries, selectedId]);
  return null;
}

/** Stands after the markers in the map, so that they are there when it looks for them. */
function OpenPopup({ markers, selectedId }: { markers: RefObject<Map<string, L.Layer>>; selectedId: string | null }) {
  useEffect(() => {
    if (selectedId) markers.current.get(selectedId)?.openPopup();
  }, [markers, selectedId]);
  return null;
}

interface CemeteryMapViewProps {
  graves: LocatedGrave[];
  cemeteries?: CemeterySummary[];
  /** By cemetery: tributes so far, and people there now. */
  visits?: Record<string, number>;
  visiting?: Record<string, number>;
  /** A grave, or a cemetery. */
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Of the headstone. */
  colorOf: (grave: LocatedGrave) => string;
}

export default function CemeteryMapView({ graves, cemeteries = NO_CEMETERIES, visits, visiting, selectedId, onSelect, colorOf }: CemeteryMapViewProps) {
  const t = useTranslations("graves");
  const tCare = useTranslations("graveCare");
  const format = useFormatter();
  const nameOf = useShapeName();
  const now = useNow();
  const markers = useRef(new Map<string, L.Layer>());
  const center = useMemo<[number, number]>(() => (graves[0] ? [graves[0].lat, graves[0].lng] : HANOI), [graves]);

  return (
    <MapContainer center={center} zoom={13} maxZoom={21} className="z-0 h-full w-full">
      <MapLayers satellite />
      {cemeteries.map(({ id, name, boundary, lat, lng }) => {
        const label = (
          <Popup>
            <div className="space-y-1 text-sm">
              <p className="font-serif text-base font-bold">{name}</p>
              {visits?.[id] ? <p>{tCare("tributeCount", { count: visits[id] })}</p> : null}
              {visiting?.[id] ? <p className="font-semibold text-teal-700">{tCare("visitingNow", { count: visiting[id] })}</p> : null}
              <p className="flex gap-4 pt-1 font-semibold">
                <Link href={`/dashboard/cemeteries/${id}`}>{tCare("openPlan")}</Link>
                {id in (visits ?? {}) && <Link href={`/dashboard/graves/3d?cemetery=${id}`}>{tCare("visit3d")}</Link>}
              </p>
            </div>
          </Popup>
        );
        if (boundary.length >= 3)
          return (
            <Polygon key={id} ref={(layer) => {
              if (layer) markers.current.set(id, layer);
              else markers.current.delete(id);
            }} positions={boundary} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.12 }}>
              {label}
            </Polygon>
          );
        return (
          lat != null && lng != null && (
            <CircleMarker key={id} ref={(layer) => {
              if (layer) markers.current.set(id, layer);
              else markers.current.delete(id);
            }} center={[lat, lng]} radius={14} pathOptions={{ color: "#f59e0b", weight: 3, fillOpacity: 0.25 }}>
              {label}
            </CircleMarker>
          )
        );
      })}
      {cemeteries.map(({ id, drawing }) => drawing.length > 0 && <DrawnShapes key={`drawn-${id}`} drawing={{ boundary: [], shapes: drawing }} nameOf={nameOf} />)}
      {graves.map((grave) => grave.facing !== null && <DrawnBox key={`tomb-${grave.id}`} box={{ ...tombSize({ ...grave, roof: false }), at: [grave.lat, grave.lng], facing: grave.facing }} color={colorOf(grave)} fill={0.6} />)}
      <MoveTo graves={graves} cemeteries={cemeteries} selectedId={selectedId} />
      {graves.map((grave) => (
        <Marker
          key={grave.id}
          position={[grave.lat, grave.lng]}
          icon={markerIcon(colorOf(grave), grave.id === selectedId, grave.incenseBurning)}
          title={grave.name}
          eventHandlers={{ click: () => onSelect(grave.id) }}
          ref={(marker) => {
            if (marker) markers.current.set(grave.id, marker);
            else markers.current.delete(grave.id);
          }}
        >
          <Popup>
            <div className="min-w-44 space-y-1 text-sm">
              <p className="flex items-center gap-2 font-serif text-base font-bold text-stone-900 dark:text-stone-100"><PersonPhoto src={grave.avatarUrl} gender={grave.gender} /> {grave.name}</p>
              {grave.cemetery && <p className="text-xs text-stone-600 dark:text-stone-300">{grave.cemetery}</p>}
              {grave.anniversary && <p className="text-xs text-stone-600 dark:text-stone-300">{tCare("anniversaryOn", { date: grave.anniversary.label })}</p>}
              {grave.lastTribute && (
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  {tCare("tributeCount", { count: grave.tributes })} · {tCare("lastTribute", { when: format.relativeTime(new Date(grave.lastTribute), now) })}
                </p>
              )}
              {grave.careDue && <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{t("needsMaintenance")}</p>}
              <p className="flex gap-4 pt-1 font-semibold">
                <Link href={`/dashboard/graves/${grave.id}`}>{tCare("openRecord")}</Link>
                <a href={directionsUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer">{tCare("directions")}</a>
              </p>
            </div>
          </Popup>
        </Marker>
      ))}
      <OpenPopup markers={markers} selectedId={selectedId} />
    </MapContainer>
  );
}
