/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import CemeteryMapView from "@/components/graves/CemeteryMapView";
import type { LocatedGrave } from "@/components/graves/CemeteryMap";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

jest.mock("leaflet/dist/leaflet.css", () => ({}));
jest.mock("leaflet", () => ({
  __esModule: true,
  default: { divIcon: jest.fn(), latLngBounds: jest.fn() },
}));
jest.mock("react-leaflet", () => {
  const Pass = ({ children }: React.PropsWithChildren) => <div>{children}</div>;
  return {
    MapContainer: Pass,
    Marker: Pass,
    Popup: Pass,
    Polygon: Pass,
    CircleMarker: Pass,
    TileLayer: () => null,
    LayersControl: Object.assign(Pass, { BaseLayer: Pass }),
    useMap: () => ({ flyTo: jest.fn(), fitBounds: jest.fn(), getZoom: () => 13 }),
  };
});

const grave: LocatedGrave = {
  id: "grave-1",
  personId: "person-1",
  name: "Nguyễn Văn Tổ",
  gender: "male",
  generation: 1,
  avatarUrl: null,
  birthYear: 1900,
  deathYear: 1970,
  status: "has_grave",
  cemetery: "Đồng Sen",
  address: null,
  lat: 21.0285,
  lng: 105.8542,
  inscription: null,
  prepared: false,
  publicMemorial: false,
  caretaker: null,
  lastCare: null,
  careDue: true,
  anniversary: null,
  tributes: 0,
  incenseBurning: false,
  style: "slab" as const,
  styleChosen: false,
  stoneName: "",
  faith: null,
  faithChosen: false,
  portrait: null,
  cemeteryId: null,
  plot: null,
  partner: null,
  order: 0,
  line: -1,
};

const labels = {
  vi: { care: "Cần chăm sóc", directions: "Chỉ đường" },
  en: { care: "Needs maintenance", directions: "Directions" },
  zh: { care: "需要维护", directions: "导航" },
} as const;

describe("CemeteryMapView", () => {
  it.each(["vi", "en", "zh"] as const)("shows a grave with its record and the way there in %s", (locale) => {
    __setLocaleForTest(locale);
    render(<CemeteryMapView graves={[grave]} selectedId={null} onSelect={jest.fn()} />);

    expect(screen.getByText("Nguyễn Văn Tổ")).toBeInTheDocument();
    expect(screen.getByText(labels[locale].care)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels[locale].directions })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=21.0285,105.8542",
    );
    expect(document.querySelector('a[href="/dashboard/graves/grave-1"]')).toBeInTheDocument();
  });
});
