/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LocationPicker from "@/components/LocationPicker";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

const MOCK_PROVINCES = [
  { id: 1,  name: "Hà Nội",      code: "ha-noi" },
  { id: 79, name: "Hồ Chí Minh", code: "ho-chi-minh" },
];

const MOCK_COMMUNES_HN = [
  { id: 10001, province_id: 1, name: "Phường Hoàn Kiếm", code: "hoan-kiem", type: "phuong" },
  { id: 10003, province_id: 1, name: "Xã Đông Anh",       code: "dong-anh",  type: "xa"     },
];

beforeEach(() => {
  __setLocaleForTest("vi");
  global.fetch = jest.fn((url: string) => {
    if (url.includes("/api/v1/provinces")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_PROVINCES),
      } as Response);
    }
    if (url.includes("/api/v1/communes")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_COMMUNES_HN),
      } as Response);
    }
    return Promise.reject(new Error(`Unexpected URL: ${url}`));
  }) as jest.Mock;
});

afterEach(() => {
  jest.resetAllMocks();
});

describe("LocationPicker", () => {
  it.each([
    ["vi", "Tỉnh/Thành phố"],
    ["en", "Province / city"],
    ["zh", "省 / 城市"],
  ] as const)("renders the province control with an accessible %s label", async (locale, label) => {
    __setLocaleForTest(locale);

    render(
      <LocationPicker
        provinceId={null}
        communeId={null}
        onChange={jest.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByRole("combobox", { name: label })).toBeEnabled());
  });

  it("renders province select with label", async () => {
    render(
      <LocationPicker
        label="Nơi sinh"
        provinceId={null}
        communeId={null}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByText("Nơi sinh")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /tỉnh/i })).toBeInTheDocument();
  });

  it("loads provinces on mount", async () => {
    render(
      <LocationPicker
        provinceId={null}
        communeId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("Hà Nội")).toBeInTheDocument();
      expect(screen.getByText("Hồ Chí Minh")).toBeInTheDocument();
    });
  });

  it("fetches communes when a province is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={null}
        communeId={null}
        onChange={onChange}
      />,
    );
    await waitFor(() => screen.getByText("Hà Nội"));

    const provinceSelect = screen.getByRole("combobox", { name: /tỉnh/i });
    fireEvent.change(provinceSelect, { target: { value: "1" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, communeId: null });
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/communes?province_id=1"),
        expect.anything()
      );
    });
  });

  it("loads communes after province selection", async () => {
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("Phường Hoàn Kiếm")).toBeInTheDocument();
      expect(screen.getByText("Xã Đông Anh")).toBeInTheDocument();
    });
  });

  it("shows commune type prefix in dropdown", async () => {
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/Phường — Phường Hoàn Kiếm/)).toBeInTheDocument();
      expect(screen.getByText(/Xã — Xã Đông Anh/)).toBeInTheDocument();
    });
  });

  it("calls onChange with commune id when commune is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={onChange}
      />,
    );
    await waitFor(() => screen.getByText("Phường Hoàn Kiếm"));

    const communeSelect = screen.getByRole("combobox", { name: /xã\/phường/i });
    fireEvent.change(communeSelect, { target: { value: "10001" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, communeId: 10001 });
  });

  it("resets commune select when province changes", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={1}
        communeId={10001}
        onChange={onChange}
      />,
    );
    await waitFor(() => screen.getByText("Phường Hoàn Kiếm"));

    const provinceSelect = screen.getByRole("combobox", { name: /tỉnh/i });
    fireEvent.change(provinceSelect, { target: { value: "79" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 79, communeId: null });
  });
});
