import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface MessageTree {
  [key: string]: string | MessageTree;
}

function readMessages(locale: "vi" | "en" | "zh"): MessageTree {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), `messages/${locale}.json`), "utf8"),
  ) as MessageTree;
}

function expectSameShape(expected: MessageTree, actual: MessageTree): void {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());
  for (const [key, expectedValue] of Object.entries(expected)) {
    const actualValue = actual[key];
    expect(typeof actualValue).toBe(typeof expectedValue);
    if (typeof expectedValue === "object" && typeof actualValue === "object") {
      expectSameShape(expectedValue, actualValue);
    }
  }
}

describe("feature-surface messages", () => {
  it("keeps feature message namespaces structurally identical for every locale", () => {
    const vietnamese = readMessages("vi");
    const namespaces = ["calendarTools", "fengShui", "tuVi", "eventsPage", "familyEventsPage", "map", "admin"];

    for (const locale of ["en", "zh"] as const) {
      const translated = readMessages(locale);
      for (const namespace of namespaces) {
        expectSameShape(
          vietnamese[namespace] as MessageTree,
          translated[namespace] as MessageTree,
        );
      }
    }
  });

  it("keeps the complete message catalog structurally identical for every locale", () => {
    const vietnamese = readMessages("vi");

    for (const locale of ["en", "zh"] as const) {
      expectSameShape(vietnamese, readMessages(locale));
    }
  });

  it("routes representative feature pages through next-intl instead of Vietnamese copy", () => {
    const files = [
      "app/dashboard/calendar/page.tsx",
      "app/dashboard/fengshui/page.tsx",
      "app/dashboard/tuvi/page.tsx",
      "app/dashboard/tuvi/compare/page.tsx",
      "app/dashboard/events/page.tsx",
      "app/dashboard/family-events/page.tsx",
      "app/dashboard/map/page.tsx",
      "app/dashboard/cemetery-map/page.tsx",
    ];
    const legacyCopy = [
      "Chọn Ngày Tốt",
      "Phong Thủy & Bát Trạch",
      "Lá Số Tử Vi",
      "So sánh Lá Số",
      "Sự kiện",
      "Sự kiện họ tộc",
      "Bản đồ gia phả",
      "Bản đồ mộ phần",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(source).toMatch(/Translations/);
      for (const copy of legacyCopy) {
        expect(source).not.toContain(copy);
      }
    }
  });

  it("routes calendar, feng shui, and Tử Vi components through feature namespaces", () => {
    const files = [
      "components/calendar/GioHoangDao.tsx",
      "components/calendar/NgayTotCalendar.tsx",
      "components/calendar/TuoiHopPanel.tsx",
      "components/calendar/NguHanhPanel.tsx",
      "components/fengshui/BatTrachPanel.tsx",
      "components/fengshui/HuongMoInfo.tsx",
      "components/fengshui/LaBanSVG.tsx",
      "components/tuvi/TuViAnalysis.tsx",
      "components/tuvi/TuViChart.tsx",
      "components/tuvi/TuViCompare.tsx",
      "components/tuvi/TuViInfoPanel.tsx",
      "components/tuvi/TuViPalaceCard.tsx",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(source).toMatch(/useTranslations\(['"](?:calendarTools|fengShui|tuVi)['"]\)/);
    }
  });
});
