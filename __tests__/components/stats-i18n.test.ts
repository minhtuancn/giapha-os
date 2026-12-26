import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(
  path.join(process.cwd(), "app/dashboard/stats/page.tsx"),
  "utf8",
);

describe("StatsPage localization", () => {
  it("uses the stats translation namespace for page states", () => {
    expect(source).toContain('useTranslations("stats")');
    expect(source).not.toContain("Thống kê gia phả");
    expect(source).not.toContain("Tổng quan số liệu về các thành viên trong dòng họ");
  });
});
