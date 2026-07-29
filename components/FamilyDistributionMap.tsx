"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { Province } from "@/types";

const PROVINCE_COORDS: Record<number, [number, number]> = {
  1:   [21.0285,  105.8542],
  2:   [22.3302,  103.8418],
  4:   [22.6665,  105.3375],
  6:   [22.1478,  106.7693],
  8:   [21.8668,  107.0283],
  10:  [22.3340,  104.0028],
  11:  [21.7767,  104.7862],
  12:  [22.3964,  103.4579],
  14:  [21.3860,  103.0188],
  15:  [20.8135,  104.8135],
  17:  [21.5928,  105.8482],
  19:  [22.1455,  106.2715],
  22:  [21.3860,  106.3472],
  24:  [21.2788,  105.9740],
  25:  [21.1862,  105.4471],
  26:  [21.3860,  105.5234],
  27:  [21.1860,  106.0760],
  30:  [20.9386,  106.4241],
  31:  [20.8449,  106.6881],
  33:  [20.4398,  106.1748],
  34:  [20.5536,  106.0336],
  35:  [20.2702,  105.9762],
  36:  [20.4138,  106.3421],
  37:  [20.2533,  105.9785],
  38:  [19.8072,  105.7852],
  40:  [18.6759,  105.6817],
  42:  [18.3421,  105.9058],
  44:  [17.4685,  106.6229],
  45:  [16.8198,  107.0994],
  46:  [16.3364,  107.5684],
  48:  [16.0544,  108.2022],
  49:  [15.5394,  108.0191],
  51:  [15.1214,  108.8046],
  52:  [14.1667,  108.9000],
  54:  [13.0882,  109.0929],
  56:  [12.2388,  109.1967],
  58:  [12.2647,  108.9099],
  60:  [11.0950,  108.2722],
  62:  [14.3500,  107.8500],
  64:  [13.9800,  108.0000],
  66:  [12.6667,  108.0500],
  67:  [12.2646,  107.6098],
  68:  [11.9465,  108.4419],
  70:  [11.5438,  107.0242],
  72:  [11.3254,  106.4774],
  74:  [11.0683,  106.6297],
  75:  [10.9528,  107.1942],
  77:  [10.6886,  107.4271],
  79:  [10.8231,  106.6297],
  80:  [10.6500,  105.6333],
  82:  [10.3580,  106.3660],
  83:  [10.2417,  106.3754],
  84:  [9.7959,   105.6543],
  86:  [10.0646,  105.7772],
  87:  [10.4943,  105.6882],
  89:  [10.3862,  105.4364],
  91:  [10.0364,  105.0791],
  92:  [10.0341,  105.7880],
  93:  [9.7526,   105.6408],
  94:  [9.3765,   105.9655],
  95:  [9.1772,   105.1520],
  96:  [9.1769,   104.8993],
};

export interface FamilyDistributionMapProps {
  members: { birth_province_id: number | null }[];
  provinces: Province[];
  height?: string;
}

export default function FamilyDistributionMap({
  members,
  provinces,
  height = "400px",
}: FamilyDistributionMapProps) {
  const t = useTranslations("featureUi");
  const mapRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;

    import("leaflet").then((L) => {
      import("leaflet/dist/leaflet.css");

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(mapRef.current!, {
        center: [16.0, 107.5],
        zoom: 5,
        scrollWheelZoom: false,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      const countMap: Record<number, number> = {};
      for (const m of members) {
        if (m.birth_province_id != null) {
          countMap[m.birth_province_id] = (countMap[m.birth_province_id] ?? 0) + 1;
        }
      }

      const maxCount = Math.max(...Object.values(countMap), 1);

      const nameMap: Record<number, string> = {};
      for (const p of provinces) nameMap[p.id] = p.name;

      for (const [idStr, count] of Object.entries(countMap)) {
        const id = parseInt(idStr, 10);
        const coords = PROVINCE_COORDS[id];
        if (!coords) continue;

        const radius = 8 + Math.round((count / maxCount) * 22);
        const opacity = 0.5 + (count / maxCount) * 0.5;

        const circle = L.circleMarker(coords, {
          radius,
          fillColor: "#d97706",
          color: "#92400e",
          weight: 1.5,
          opacity: 1,
          fillOpacity: opacity,
        });

        const provinceName = nameMap[id] ?? t("provinceFallback", { id });
        circle.bindTooltip(
          `<strong>${provinceName}</strong><br/>${t("memberCount", { count })}`,
          { direction: "top", sticky: true },
        );

        circle.addTo(map);
      }

      instanceRef.current = map;
    });

    return () => {
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
    };
  }, [members, provinces, t]);

  return (
    <div
      ref={mapRef}
      style={{ height, width: "100%", borderRadius: "0.5rem", zIndex: 0 }}
      className="border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-800"
    />
  );
}
