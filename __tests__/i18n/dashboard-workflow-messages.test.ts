import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface MessageTree {
  [key: string]: string | MessageTree;
}

function expectSameMessageShape(
  expected: MessageTree,
  actual: MessageTree,
  path = "dashboardWorkflow",
): void {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());

  for (const [key, expectedValue] of Object.entries(expected)) {
    const actualValue = actual[key];
    expect(typeof actualValue).toBe(typeof expectedValue);
    if (typeof expectedValue === "object" && typeof actualValue === "object") {
      expectSameMessageShape(expectedValue, actualValue, `${path}.${key}`);
    }
  }
}

function readMessages(locale: "vi" | "en" | "zh"): MessageTree {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), `messages/${locale}.json`), "utf8"),
  ) as MessageTree;
}

describe("dashboard workflow messages", () => {
  it("keeps the dashboard workflow namespace identical for every locale", () => {
    const vietnamese = readMessages("vi").dashboardWorkflow as MessageTree;

    for (const locale of ["en", "zh"] as const) {
      expectSameMessageShape(
        vietnamese,
        readMessages(locale).dashboardWorkflow as MessageTree,
      );
    }
  });

  it("routes completed dashboard shell surfaces through next-intl", () => {
    const files = [
      "components/DashboardMemberList.tsx",
      "components/AIChatModal.tsx",
      "components/MemberDetailModal.tsx",
      "components/DashboardHeader.tsx",
      "components/settings/ThemeSettings.tsx",
      "components/settings/CalendarSettings.tsx",
      "components/settings/LocalizationSettings.tsx",
      "app/dashboard/layout.tsx",
      "components/MemberForm.tsx",
      "components/RelationshipManager.tsx",
      "components/settings/SystemSettingsForm.tsx",
      "app/dashboard/page.tsx",
      "app/dashboard/members/page.tsx",
      "app/dashboard/settings/page.tsx",
      "components/GlobalSearch.tsx",
      "components/AdvancedSearch.tsx",
      "components/HeaderMenu.tsx",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(source).toMatch(/Translations\("dashboardWorkflow"\)/);
    }
  });

  it("includes the member, relationship, route, and menu keys used by the resumed dashboard slice", () => {
    const vietnamese = readMessages("vi").dashboardWorkflow as MessageTree;
    const requiredPaths = [
      "memberForm.birthNamePlaceholder",
      "memberForm.education.university",
      "relationships.addFailed",
      "relationships.groups.spouse",
      "relationships.direction.parent",
      "relationships.autoAssignedGender",
      "dashboardHome.features.familyTree.title",
      "dashboardHome.adminFeatures.settings.description",
      "dashboardHome.upcomingEvents",
      "familyTree.findDuplicates",
      "settingsPage.branchManagement",
      "headerMenu.superAdmin",
    ];

    for (const path of requiredPaths) {
      const value = path
        .split(".")
        .reduce<string | MessageTree | undefined>(
          (current, key) =>
            typeof current === "object" ? current[key] : undefined,
          vietnamese,
        );
      expect(typeof value).toBe("string");
    }
  });

  it("does not leave the original Vietnamese validation and relationship copy in the migrated components", () => {
    const files = [
      "components/MemberForm.tsx",
      "components/RelationshipManager.tsx",
    ];
    const legacyCopy = [
      "Ngày sinh không hợp lệ. Vui lòng kiểm tra lại.",
      "Không thể thêm mối quan hệ:",
      "Thêm Quan Hệ Mới",
      "Thêm Nhanh Vợ/Chồng",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      for (const copy of legacyCopy) {
        expect(source).not.toContain(copy);
      }
    }
  });

  it("does not leave locale-specific labels or example prefixes in the migrated search and settings controls", () => {
    const files = [
      "components/AdvancedSearch.tsx",
      "components/settings/LocalizationSettings.tsx",
    ];
    const legacyCopy = [
      "Vd: 1950",
      "Vd: 2000",
      "Vd: 2010",
      "Vd: 2020",
      "Vd: 1",
      "Vd: 5",
      ">Vietnamese<",
      ">English<",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      for (const copy of legacyCopy) {
        expect(source).not.toContain(copy);
      }
    }
  });
});
