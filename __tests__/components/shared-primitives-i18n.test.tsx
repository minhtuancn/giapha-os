/**
 * @jest-environment jsdom
 */
import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import DateInput, { type DateValue } from "@/components/DateInput";
import LoadingComponent from "@/components/LoadingComponent";
import ViewToggle from "@/components/ViewToggle";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

type Locale = "vi" | "en" | "zh";

jest.mock("@/components/DashboardContext", () => ({
  useDashboard: () => ({ view: "list", setView: jest.fn() }),
}));

jest.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.PropsWithChildren) => React.createElement("div", props, children),
  },
}));

const labels = {
  vi: { solar: "Dương lịch", list: "Danh sách", loading: "Đang tải dữ liệu gia phả..." },
  en: { solar: "Solar calendar", list: "List", loading: "Loading family data..." },
  zh: { solar: "阳历", list: "列表", loading: "正在加载家谱数据..." },
} satisfies Record<Locale, { readonly solar: string; readonly list: string; readonly loading: string }>;

function renderWithLocale(locale: Locale, ui: React.ReactNode) {
  __setLocaleForTest(locale);
  return render(ui);
}

function DateInputHarness() {
  const [value, setValue] = useState<DateValue>({
    solar: { year: 2025, month: 2, day: 11 },
    lunar: { year: 2025, month: 1, day: 14, isLeapMonth: false },
  });

  return <DateInput label="Date" value={value} onChange={setValue} />;
}

function MultipleDateInputs() {
  return (
    <>
      <DateInputHarness />
      <DateInputHarness />
    </>
  );
}

describe("shared localized primitives", () => {
  it.each(["vi", "en", "zh"] as const)("renders accessible controls and feedback in %s", (locale) => {
    renderWithLocale(
      locale,
      <>
        <DateInputHarness />
        <ViewToggle />
        <LoadingComponent />
      </>,
    );

    expect(screen.getByRole("button", { name: labels[locale].solar })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: labels[locale].list })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: labels[locale].loading })).toBeInTheDocument();
  });

  it.each(["vi", "en", "zh"] as const)("preserves lunar and solar numeric values when switching modes in %s", (locale) => {
    renderWithLocale(locale, <DateInputHarness />);

    fireEvent.click(screen.getByRole("button", { name: /lunar|âm lịch|阴历/i }));

    expect(screen.getAllByRole("spinbutton").map((input) => input.getAttribute("value"))).toEqual(["14", "1", "2025"]);
    expect(screen.getAllByRole("textbox").map((input) => input.getAttribute("value"))).toEqual(["11", "2", "2025"]);
  });

  it("uses unique label associations for multiple date inputs", () => {
    renderWithLocale("en", <MultipleDateInputs />);

    const inputIds = screen.getAllByRole("spinbutton").map((input) => input.id);

    expect(new Set(inputIds).size).toBe(inputIds.length);
    expect(screen.getAllByLabelText("Day")).toHaveLength(2);
  });

  it("keeps every mobile view control at the 44px target", () => {
    renderWithLocale("en", <ViewToggle />);

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("min-h-11", "min-w-11");
    }
  });
});
