/**
 * @jest-environment jsdom
 */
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

  it("keeps search controls in overflow and profile controls in HeaderMenu", () => {
    const topNav = readFileSync(resolve(process.cwd(), "components/TopNav.tsx"), "utf8");
    const headerMenu = readFileSync(resolve(process.cwd(), "components/HeaderMenu.tsx"), "utf8");
    const overflow = readFileSync(resolve(process.cwd(), "components/DashboardOverflowMenu.tsx"), "utf8");

    expect(overflow).toContain('data-testid="dashboard-header-overflow"');
    expect(overflow).toContain("lg:hidden");
    expect(topNav).toContain("hidden min-w-0");
    expect(topNav).toContain("lg:flex");
    expect(topNav).not.toContain("sm:flex");
    expect(topNav).toContain("GlobalSearch");
    expect(topNav).toContain("AdvancedSearch");
    expect(topNav).toContain("<HeaderMenu onOpenAiChat");
    expect(topNav).toContain("<LanguageSwitcher />");
    expect(topNav).not.toContain("useTheme");
    expect(topNav).not.toContain("<Robot");
    expect(headerMenu).toContain("LanguageSwitcher");
    expect(headerMenu).toContain("useTheme");
    expect(headerMenu).toContain("onOpenAiChat");
  });
});
