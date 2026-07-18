/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import CemeteryMapView from "@/components/CemeteryMapView";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

jest.mock("leaflet/dist/leaflet.css", () => ({}));
jest.mock("leaflet/dist/images/marker-icon.png", () => "marker-icon");
jest.mock("leaflet/dist/images/marker-icon-2x.png", () => "marker-icon-2x");
jest.mock("leaflet/dist/images/marker-shadow.png", () => "marker-shadow");
jest.mock("leaflet", () => ({
  __esModule: true,
  default: {
    Icon: { Default: { mergeOptions: jest.fn() } },
    divIcon: jest.fn(),
  },
}));
jest.mock("react-leaflet", () => ({
  MapContainer: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Marker: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Popup: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  TileLayer: () => null,
}));

const labels = {
  vi: { unknown: "Không rõ tên", status: "Trạng thái:" },
  en: { unknown: "Unknown name", status: "Status:" },
  zh: { unknown: "姓名未知", status: "状态：" },
} as const;

describe("CemeteryMapView", () => {
  it.each(["vi", "en", "zh"] as const)("renders localized popup status in %s", (locale) => {
    __setLocaleForTest(locale);
    render(
      <CemeteryMapView
        graves={[{
          id: "grave-1",
          person_id: "person-1",
          grave_status: "has_grave",
          cemetery_name: null,
          cemetery_address: null,
          gps_lat: 21.0285,
          gps_lng: 105.8542,
          public_memorial: false,
          persons: null,
        }]}
      />,
    );

    expect(screen.getByText(labels[locale].unknown)).toBeInTheDocument();
    expect(screen.getByText(labels[locale].status)).toBeInTheDocument();
  });
});
