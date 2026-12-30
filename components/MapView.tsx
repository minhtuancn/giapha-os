"use client";

import L from "leaflet";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { MapContainer, Marker, Popup } from "react-leaflet";
import type { BirthPlace } from "@/components/MapViewWrapper";
import MapLayers from "@/components/graves/MapLayers";

const VIETNAM: [number, number] = [16.047079, 108.20623];

/** One round mark for each place, with how many were born there. */
const mark = (count: number) =>
  L.divIcon({
    className: "",
    html: `<span style="display:grid;place-items:center;width:44px;height:44px;border-radius:9999px;background:#0f766e;border:3px solid #fff;color:#fff;font:700 16px/1 sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.35)">${count}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

export default function MapView({ places }: { places: BirthPlace[] }) {
  const t = useTranslations("map");
  const bounds = useMemo(() => (places.length > 1 ? L.latLngBounds(places.map(({ at }) => at)).pad(0.2) : undefined), [places]);
  return (
    <MapContainer {...(bounds ? { bounds } : { center: places[0]?.at ?? VIETNAM, zoom: places.length ? 12 : 6 })} maxZoom={18} className="z-0 h-full w-full">
      <MapLayers />
      {places.map(({ place, at, people }) => (
        <Marker key={place} position={at} icon={mark(people.length)} title={place} alt={t("bornHere", { place, count: people.length })}>
          <Popup>
            <p className="!my-0 text-base font-semibold text-stone-900">{place}</p>
            <ul className="mt-2 max-h-56 min-w-48 overflow-y-auto">
              {people.map(({ id, name, year }) => (
                <li key={id}>
                  <Link href={`/dashboard/members/${id}`} className="flex min-h-11 items-center text-base !text-teal-800">
                    {name}
                    {year ? ` (${year})` : ""}
                  </Link>
                </li>
              ))}
            </ul>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
