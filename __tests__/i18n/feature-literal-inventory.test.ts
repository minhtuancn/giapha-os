import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const VIETNAMESE_CHARACTER = /[À-ỹ]/;

const REVIEWED_ALLOWLIST: Record<string, readonly string[]> = {
  "components/BotAISettings.tsx": [
    'content: "Xin chào! Trả lời ngắn gọn bằng tiếng Việt."',
  ],
  "components/calendar/NguHanhPanel.tsx": ["'Tương sinh'", "'Tương khắc'"],
  "components/fengshui/BatTrachPanel.tsx": ["'nữ'", 'value="nữ"'],
  "components/fengshui/LaBanSVG.tsx": [
    "value: 'Bắc'",
    "value: 'Đông Bắc'",
    "value: 'Đông'",
    "value: 'Đông Nam'",
    "value: 'Nam'",
    "value: 'Tây Nam'",
    "value: 'Tây'",
    "value: 'Tây Bắc'",
    "24 Sơn labels",
    "Bát Quái symbols",
  ],
  "components/KinshipFinder.tsx": ['includes("họ hàng")'],
  "components/tuvi/TuViAnalysis.tsx": ["Phân tích lá số tử vi cho member"],
  "components/tuvi/TuViPalaceCard.tsx": ["Kim:", "Mộc:", "Thủy:", "Hỏa:", "Thổ:", "Đ:"],
  "components/FamilyBookExport.tsx": ["Traditional Gia Phả PDF"],
  "components/FamilyNodeCard.tsx": ['"Chồng", "Vợ"'],
  "app/memorial/[id]/page.tsx": ["Gia Tộc Số"],
};

const MIGRATED_VISIBLE_FILES = [
  "components/graves/PanoramaViewer.tsx",
  "components/FamilyDistributionMap.tsx",
  "components/RootSelector.tsx",
  "components/DuplicateResultsModal.tsx",
  "components/RichNoteEditor.tsx",
  ...Object.keys(REVIEWED_ALLOWLIST),
] as const;

function findUnapprovedVietnameseLines(source: string, allowlist: readonly string[]): string[] {
  return source
    .split("\n")
    .filter((line) => VIETNAMESE_CHARACTER.test(line))
    .filter((line) => !allowlist.some((approved) => line.includes(approved)));
}

describe("Todo 7 visible-literal inventory", () => {
  it("allows only reviewed non-visible values and rejects visible Vietnamese literals", () => {
    for (const file of MIGRATED_VISIBLE_FILES) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(findUnapprovedVietnameseLines(source, REVIEWED_ALLOWLIST[file] ?? [])).toEqual([]);
    }
  });

  it("fails when an unapproved visible Vietnamese literal is injected", () => {
    expect(findUnapprovedVietnameseLines('<button>Chuỗi giao diện chưa dịch</button>', [])).toEqual([
      '<button>Chuỗi giao diện chưa dịch</button>',
    ]);
  });
});
