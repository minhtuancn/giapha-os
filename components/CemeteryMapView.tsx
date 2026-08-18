"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import type { GraveStatus } from "@/types";
import Link from "next/link";
import { useTranslations } from "next-intl";

// Fix Leaflet default marker icons
L.Icon.Default.mergeOptions({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  iconUrl: require("leaflet/dist/images/marker-icon.png"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  iconRetinaUrl: require("leaflet/dist/images/marker-icon-2x.png"),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  shadowUrl: require("leaflet/dist/images/marker-shadow.png"),
});

// Color-coded circle markers by grave status
function makeCircleIcon(status: GraveStatus): L.DivIcon {
  const COLOR_MAP: Record<GraveStatus, string> = {
    no_grave:     "#ef4444", // red
    has_grave:    "#22c55e", // green
    grave_moved:  "#f97316", // orange
    cremated_urn: "#3b82f6", // blue
    unknown:      "#a8a29e", // stone
  };
  const color = COLOR_MAP[status] ?? COLOR_MAP.unknown;
  return L.divIcon({
    className: "",
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.35)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -10],
  });
}

export interface GraveMapPoint {
  id: string;
  person_id: string;
  grave_status: GraveStatus;
  cemetery_name: string | null;
  cemetery_address: string | null;
  gps_lat: number;
  gps_lng: number;
  public_memorial: boolean;
  persons: { id: string; full_name: string; death_year: number | null } | null;
}

interface CemeteryMapViewProps {
  graves: GraveMapPoint[];
}

export default function CemeteryMapView({ graves }: CemeteryMapViewProps) {
  const t = useTranslations("graves");
  const statusLabels: Record<GraveStatus, string> = {
    no_grave: t("status.noGrave"),
    has_grave: t("status.hasGrave"),
    grave_moved: t("status.graveMoved"),
    cremated_urn: t("status.crematedUrn"),
    unknown: t("status.unknown"),
  };
  const center: [number, number] = graves.length > 0
    ? [graves[0].gps_lat, graves[0].gps_lng]
    : [21.0285, 105.8542]; // Hanoi default

  return (
    <div className="relative z-0 overflow-hidden rounded-xl"><MapContainer
      center={center}
      zoom={13}
      style={{ height: "100%", width: "100%", borderRadius: "12px" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {graves.map((g) => (
        <Marker
          key={g.id}
          position={[g.gps_lat, g.gps_lng]}
          icon={makeCircleIcon(g.grave_status)}
        >
          <Popup>
            <div className="text-sm space-y-1 min-w-[180px]">
              <p className="font-semibold text-stone-800 dark:text-stone-100">
                {g.persons?.full_name ?? t("unknownName")}
              </p>
              {g.persons?.death_year && (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t("deathYear", { year: g.persons.death_year })}</p>
              )}
              <p className="text-xs">
                <span className="font-medium">{t("statusLabel")}</span>{" "}
                {statusLabels[g.grave_status]}
              </p>
              {g.cemetery_name && (
                <p className="text-xs">
                  <span className="font-medium">{t("cemeteryLabel")}</span> {g.cemetery_name}
                </p>
              )}
              {g.cemetery_address && (
                <p className="text-xs text-stone-400 dark:text-stone-500">{g.cemetery_address}</p>
              )}
              <Link
                href={`/dashboard/members/${g.person_id}`}
                className="block mt-2 text-xs font-medium text-amber-600 hover:text-amber-800"
              >
                {t("viewDetails")}
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer></div>
  );
}
