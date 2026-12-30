"use client";

import { useTranslations } from "next-intl";
import { LayerGroup, LayersControl, TileLayer } from "react-leaflet";

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const above = (service: string) => `${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}`;

/** Streets, or the ground as seen from above with roads and names on it. Zooming goes on past the sharpest picture. */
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
        <LayerGroup>
          <TileLayer attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics" url={above("World_Imagery")} maxNativeZoom={18} maxZoom={21} />
          <TileLayer url={above("Reference/World_Transportation")} maxNativeZoom={17} maxZoom={21} zIndex={2} />
          <TileLayer url={above("Reference/World_Boundaries_and_Places")} maxNativeZoom={17} maxZoom={21} zIndex={3} />
        </LayerGroup>
      </LayersControl.BaseLayer>
    </LayersControl>
  );
}
