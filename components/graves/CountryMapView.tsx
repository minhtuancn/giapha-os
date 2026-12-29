"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, useMap } from "react-leaflet";
import type { ProvinceVisits } from "@/lib/graves/country";
import MapLayers from "./MapLayers";

const VIETNAM: [[number, number], [number, number]] = [[8.4, 102.1], [23.4, 109.5]];

/** A disc that grows with the number written on it. */
function disc(total: number, most: number, chosen: boolean): L.DivIcon {
  const size = Math.round(34 + 26 * Math.sqrt(total / most));
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${chosen ? "#b45309" : "#0f766e"};color:#fff;font:600 13px Inter,sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)">${total}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function MoveTo({ province }: { province?: ProvinceVisits }) {
  const map = useMap();
  useEffect(() => {
    if (province) map.flyTo([province.lat, province.lng], 8, { duration: 0.8 });
  }, [map, province]);
  return null;
}

export default function CountryMapView({ provinces, chosen, onChoose }: { provinces: ProvinceVisits[]; chosen: string | null; onChoose: (name: string) => void }) {
  const t = useTranslations("graveCare");
  const most = Math.max(1, ...provinces.map(({ total }) => total));
  return (
    <MapContainer bounds={VIETNAM} className="z-0 h-full w-full">
      <MapLayers />
      <MoveTo province={provinces.find(({ name }) => name === chosen)} />
      {provinces.map(({ name, lat, lng, total, recent }) => (
        <Marker key={name} position={[lat, lng]} icon={disc(total, most, name === chosen)} title={name} alt={`${name}: ${t("countryTotal", { count: total })}`} eventHandlers={{ click: () => onChoose(name) }}>
          <Popup>
            <p className="font-serif text-base font-bold">{name}</p>
            <p className="text-sm">{t("countryTotal", { count: total })}</p>
            <p className="text-sm">{t("countryRecent", { count: recent })}</p>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
