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
    expect(topNav).toContain("md:flex");
    expect(topNav).not.toContain("sm:flex");
    expect(topNav).toContain("GlobalSearch");
    expect(topNav).toContain("AdvancedSearch");
    expect(topNav).toContain("<HeaderMenu onOpenAiChat");
    expect(topNav).toContain("<LanguageSwitcher />");
    expect(topNav).not.toContain("useTheme");
    expect(topNav).toContain("aria-label={tAssistant(\"title\")}");
    expect(headerMenu).toContain("LanguageSwitcher");
    expect(headerMenu).toContain("useTheme");
    expect(headerMenu).toContain("onOpenAiChat");
  });

  it("localizes the guest About link and avoids duplicate tablet menus", () => {
    const topNav = readFileSync(resolve(process.cwd(), "components/TopNav.tsx"), "utf8");

    expect(topNav).toContain('const tNav = useTranslations("nav")');
    expect(topNav).toContain('{tNav("about")}');
    expect(topNav).toContain('<div className="md:hidden">');
    expect(topNav).not.toContain("Giới thiệu");
  });

  it("localizes the add-member page across supported languages", () => {
    const page = readFileSync(resolve(process.cwd(), "app/dashboard/members/new/page.tsx"), "utf8");
    expect(page).toContain('getTranslations("members")');
    expect(page).toContain('getTranslations("dashboardWorkflow")');
    expect(page).toContain('aria-label={tActions("back")}');
    expect(page).not.toContain("Thêm Thành Viên Mới");
    expect(page).not.toContain("Quay lại");
    expect(page).toContain("getUserFamilies(profile.id)");
    expect(page).toContain("resolveFamilyForUser(families, requestedFamily)");
    expect(page).toContain("familyContextRequiredTitle");
    expect(page).toContain("parent={parentPerson ?? undefined}");

    for (const locale of ["en", "vi", "zh"]) {
      const messages = JSON.parse(
        readFileSync(resolve(process.cwd(), `messages/${locale}.json`), "utf8"),
      );
      expect(messages.members.addMemberPageTitle).toBeTruthy();
      expect(messages.members.childOf).toBeTruthy();
      expect(messages.members.generationTransition).toContain("{from}");
      expect(messages.dashboardWorkflow.accessDeniedTitle).toBeTruthy();
      expect(messages.dashboardWorkflow.addMemberPermissionDenied).toBeTruthy();
      expect(messages.dashboardWorkflow.familyContextRequiredTitle).toBeTruthy();
      expect(messages.dashboardWorkflow.familyContextRequired).toBeTruthy();
      expect(messages.dashboardWorkflow.chooseFamily).toBeTruthy();
    }
  });

  it("shows lineage write actions only to editors", () => {
    const page = readFileSync(resolve(process.cwd(), "app/dashboard/lineage/page.tsx"), "utf8");
    const manager = readFileSync(resolve(process.cwd(), "components/LineageManager.tsx"), "utf8");
    const meRoute = readFileSync(resolve(process.cwd(), "app/api/v1/me/route.ts"), "utf8");

    expect(page).toContain('apiClient.get("/api/v1/me")');
    expect(page).toContain("permissions?.canManageLineage");
    expect(page).toContain("canEdit={canEdit}");
    expect(page).not.toContain("useUser");
    expect(meRoute).toContain("canManageLineage");
    expect(manager).toContain("canEdit: boolean");
    expect(manager).toContain("if (!canEdit || !updates) return;");
    expect(manager).toContain("{!canEdit && updates && changedCount > 0 && !applied");
    expect(manager).toContain('t("readOnlyHint")');

    for (const locale of ["en", "vi", "zh"]) {
      const messages = JSON.parse(
        readFileSync(resolve(process.cwd(), `messages/${locale}.json`), "utf8"),
      );
      expect(messages.lineage.readOnlyHint).toBeTruthy();
    }
  });

  it("gives the icon-only admin link an accessible name", () => {
    const topNav = readFileSync(resolve(process.cwd(), "components/TopNav.tsx"), "utf8");
    expect(topNav).toContain("aria-label={label}");
  });
});
