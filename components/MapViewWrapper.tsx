"use client";

import dynamic from "next/dynamic";

export interface BirthPlace {
  place: string;
  at: [number, number];
  people: Array<{ id: string; name: string; year: number | null }>;
}

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

export default function MapViewWrapper({ places }: { places: BirthPlace[] }) {
  return <MapView places={places} />;
}
