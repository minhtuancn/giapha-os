import { readdirSync, readFileSync } from "fs";
import { join } from "path";

/** Vietnamese that is data or a proper name, not interface text. */
const ALLOWED: Record<string, RegExp> = {
  "app/about/page.tsx": /Minh Tuấn/,
  "app/f/[slug]/dashboard/page.tsx": /ÂL/,
  "app/login/page.tsx": /Gia Tộc Số/,
  "app/memorial/[id]/page.tsx": /Gia Tộc Số/,
  "components/BatchPhotoUpload.tsx": /Chọn/,
  "components/BotAISettings.tsx": /Xin chào/,
  "components/BrandLogo.tsx": /Gia Tộc Số|Biểu trưng/,
  "components/BubbleMapTree.tsx": /Nữ/,
  "components/DailyFortuneCard.tsx": /const (stems|branches|goodBranches)/,
  "components/DashboardViews.tsx": /Nữ/,
  "components/ExportButton.tsx": /pageIdx/, // jsPDF fonts lack Chinese, the caption stays as is
  "components/FamilyFeed.tsx": /giỗ/,
  "components/FamilyStats.tsx": /./, // zodiac signs and animals are keys
  "components/Footer.tsx": /Gia Tộc Số|Minh Tuấn/,
  "components/KinshipFinder.tsx": /họ hàng/,
  "components/LanguageSwitcher.tsx": /Tiếng Việt/,
  "components/MemberForm.tsx": /<option|value/,
  "components/calendar/NgayTotCalendar.tsx": /Trực/,
  "components/calendar/NguHanhPanel.tsx": /Tương/,
  "components/fengshui/BatTrachPanel.tsx": /nữ/,
  "components/fengshui/LaBanSVG.tsx": /value:/,
  "components/kinship/KinshipLookup.tsx": /./, // the Vietnamese kinship vocabulary itself
  "components/tree3d/DemoTree3D.tsx": /^  \["/, // names of an invented family
  "components/tuvi/TuViAnalysis.tsx": /prompt/,
  "components/tuvi/TuViPalaceCard.tsx": /#/,
};

const VIETNAMESE = /[ăâđêôơưàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;

const files = ["app", "components"].flatMap((dir) =>
  readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf-8" })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(dir, file)),
);

it("keeps interface text in the message files", () => {
  const found = files.flatMap((file) =>
    readFileSync(join(process.cwd(), file), "utf-8")
      .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
      .split("\n")
      .map((line, index) => ({ line: line.replace(/(^|\s)\/\/.*/, ""), at: `${file}:${index + 1}` }))
      .filter(({ line }) => VIETNAMESE.test(line) && !ALLOWED[file]?.test(line))
      .map(({ line, at }) => `${at} ${line.trim()}`),
  );
  expect(found).toEqual([]);
});
