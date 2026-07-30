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

const MOCK_WARDS_HN = [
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
    if (url.includes("/api/v1/wards")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_WARDS_HN),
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
        wardId={null}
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
        wardId={null}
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
        wardId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("Hà Nội")).toBeInTheDocument();
      expect(screen.getByText("Hồ Chí Minh")).toBeInTheDocument();
    });
  });

  it("fetches wards when a province is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={null}
        wardId={null}
        onChange={onChange}
      />,
    );
    await waitFor(() => screen.getByText("Hà Nội"));

    const provinceSelect = screen.getByRole("combobox", { name: /tỉnh/i });
    fireEvent.change(provinceSelect, { target: { value: "1" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, wardId: null });
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/wards?province_id=1"),
        expect.anything()
      );
    });
  });

  it("loads wards after province selection", async () => {
    render(
      <LocationPicker
        provinceId={1}
        wardId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("Phường Hoàn Kiếm")).toBeInTheDocument();
      expect(screen.getByText("Xã Đông Anh")).toBeInTheDocument();
    });
  });

  it("shows ward type prefix in dropdown", async () => {
    render(
      <LocationPicker
        provinceId={1}
        wardId={null}
        onChange={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/Phường — Phường Hoàn Kiếm/)).toBeInTheDocument();
      expect(screen.getByText(/Xã — Xã Đông Anh/)).toBeInTheDocument();
    });
  });

  it("calls onChange with ward id when ward is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={1}
        wardId={null}
        onChange={onChange}
      />,
    );
    await waitFor(() => screen.getByText("Phường Hoàn Kiếm"));

    const wardSelect = screen.getByRole("combobox", { name: /xã\/phường/i });
    fireEvent.change(wardSelect, { target: { value: "10001" } });
    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, wardId: 10001 });
  });
});
