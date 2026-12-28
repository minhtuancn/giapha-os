"use client";

import { useTranslations } from "next-intl";
import { LayersControl, TileLayer } from "react-leaflet";

/** Streets, or the ground as seen from above. Zooming goes on past the sharpest picture. */
export default function MapLayers({ satellite = false }: { satellite?: boolean }) {
  const t = useTranslations("graveCare");
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked={!satellite} name={t("streetMap")}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxNativeZoom={19}
          maxZoom={21}
        />
      </LayersControl.BaseLayer>
      <LayersControl.BaseLayer checked={satellite} name={t("satelliteMap")}>
        <TileLayer
          attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          maxNativeZoom={18}
          maxZoom={21}
        />
      </LayersControl.BaseLayer>
    </LayersControl>
  );
}
