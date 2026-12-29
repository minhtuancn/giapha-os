/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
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
  vi: { list: "Danh sách", loading: "Đang tải dữ liệu gia phả..." },
  en: { list: "List", loading: "Loading family data..." },
  zh: { list: "列表", loading: "正在加载家谱数据..." },
} satisfies Record<Locale, { readonly list: string; readonly loading: string }>;

function renderWithLocale(locale: Locale, ui: React.ReactNode) {
  __setLocaleForTest(locale);
  return render(ui);
}

describe("shared localized primitives", () => {
  it.each(["vi", "en", "zh"] as const)("renders accessible controls and feedback in %s", (locale) => {
    renderWithLocale(
      locale,
      <>
        <ViewToggle />
        <LoadingComponent />
      </>,
    );

    expect(screen.getByRole("button", { name: labels[locale].list })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: labels[locale].loading })).toBeInTheDocument();
  });

  it("keeps every mobile view control at the 44px target", () => {
    renderWithLocale("en", <ViewToggle />);

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("min-h-11", "min-w-11");
    }
  });
});
