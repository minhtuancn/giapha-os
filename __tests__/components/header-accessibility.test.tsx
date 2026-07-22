/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const refresh = jest.fn();

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "vi",
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

describe("header accessibility", () => {
  it("opens the locale menu with ARIA state and returns focus on Escape", () => {
    render(<LanguageSwitcher />);

    const trigger = screen.getByRole("button", { name: "language" });
    trigger.focus();
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "English" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps dashboard controls in the overflow menu through the 640px breakpoint", () => {
    const header = readFileSync(resolve(process.cwd(), "components/DashboardHeader.tsx"), "utf8");
    const overflow = readFileSync(resolve(process.cwd(), "components/DashboardOverflowMenu.tsx"), "utf8");
    const publicHeader = readFileSync(resolve(process.cwd(), "components/PublicHeader.tsx"), "utf8");

    expect(overflow).toContain('data-testid="dashboard-header-overflow"');
    expect(overflow).toContain("lg:hidden");
    expect(header).toContain("hidden min-w-0");
    expect(header).toContain("lg:flex");
    expect(header).not.toContain("sm:flex");
    expect(header).toContain("GlobalSearch");
    expect(header).toContain("AdvancedSearch");
    expect(header).toContain("LanguageSwitcher");
    expect(publicHeader).toContain("<LanguageSwitcher />");
  });
});
