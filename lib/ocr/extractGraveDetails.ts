import type { GraveOcrDraft } from "@/lib/ocr/types";
import { toPlain } from "@/utils/plain";

const NOT_A_NAME = /^(?:liet s[iy]$|ho ten|ho va ten|sinh|mat|tu tran|ta the|qua doi|hy sinh|tu nan|huong (?:tho|duong)|nghia trang|khu|lo|hang|mo so|phan mo|to quoc|ghi cong|que quan|nguyen quan|tru quan|don vi|chuc vu|cap bac|lap mo|con chau|vinh biet|doi doi|an nghi|noi an nghi|kinh lap|dong ho|gia dinh|ngay|gio|thang|nam|tuoi|via)(?= |$)/;
/** Words before the name that are not part of it. */
const TITLE = /^(?:phần\s+mộ|mộ\s+phần|liệt\s*s[ỹĩ]|hiển\s+(?:khảo|tỷ)|cụ\s+(?:ông|bà)|cụ|ông|bà|anh|chị|cô|chú|bác)\s*[:.]?\s+/iu;
const DATE = /\d{1,2}\s*[/.–-]\s*\d{1,2}\s*[/.–-]\s*\d{4}|(?<!\d)\d{4}(?!\d)/g;

function normalizeLines(rawText: string): string[] {
  return rawText
    .normalize("NFC")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function getLabelValue(line: string, label: string): string | undefined {
  const match = line.match(new RegExp(`^${label}\\s*[:.-]?\\s*(.+)$`, "iu"));
  return match?.[1]?.trim();
}

/** 5 . 3 . 1988 as 5-3-1988 */
const tidy = (date: string) => date.replace(/\s+/g, "").replace(/[.–]/g, "-");
const datesIn = (text: string | undefined) => (text?.match(DATE) ?? []).map(tidy).filter((date) => Number(date.slice(-4)) > 1000 && Number(date.slice(-4)) <= new Date().getFullYear());
/** "ngày 12 tháng 3 năm 1988" as 12/3/1988 */
const inDigits = (line: string) => line.replace(/(\d{1,2})\s*tháng\s*(\d{1,2})\s*(?:âm lịch|AL|ÂL)?,?\s*(?:năm\s*)?(\d{4})/giu, "$1/$2/$3");

const withoutTitle = (line: string): string => {
  const rest = line.replace(TITLE, "");
  return rest === line ? line : withoutTitle(rest);
};

function nameIn(line: string): string | undefined {
  const name = withoutTitle(line.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""));
  const tokens = name.split(" ");
  const isName = tokens.length >= 2 && tokens.length <= 6 && tokens.every((token) => /^\p{Lu}\p{L}*$/u.test(token)) && /[À-ỹĐđ]/u.test(name) && !NOT_A_NAME.test(toPlain(name));
  return isName ? name : undefined;
}

/**
 * NGUYỄN VĂN AN as Nguyễn Văn An: stones are mostly cut in capitals. The small
 * tilde of the commonest family name is often missed, and Nguyên is none.
 */
const asWritten = (name: string) => cased(name).replace(/^Nguy[êe]n(?= )/, "Nguyễn");
const cased = (name: string) => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()) : name);

/** What the words on a stone seem to say. Only proposed to people, never saved as it is. */
export function extractGraveDetails(rawText: string): GraveOcrDraft {
  const lines = normalizeLines(rawText).map(inDigits);
  const draft: GraveOcrDraft = {};

  for (const line of lines) {
    const fullName = getLabelValue(line, "họ\\s*(?:và\\s*)?tên");
    if (fullName) draft.fullName = asWritten(fullName);

    const died = line.search(/(?<!\p{L})(?:mất|từ\s*trần|tạ\s*thế|qua\s*đời|hy\s*sinh)(?!\p{L})/iu);
    const born = line.search(/(?<!\p{L}|hy\s)sinh(?!\p{L})/iu);
    // Both may stand on one line.
    const birthDate = born >= 0 ? datesIn(line.slice(born, died > born ? died : undefined))[0] : undefined;
    if (birthDate) draft.birthDate ??= birthDate;
    const deathDate = died >= 0 ? datesIn(line.slice(died, born > died ? born : undefined))[0] : undefined;
    if (deathDate) draft.deathDate ??= deathDate;

    const cemetery = getLabelValue(line, "nghĩa\\s*trang");
    if (cemetery) draft.cemetery = cemetery;

    const section = line.match(/(?<!\p{L})khu\s*[:.-]?\s*([\p{L}\d]+)(?!\p{L})/iu)?.[1];
    if (section) draft.section = section;

    const plot = line.match(/(?<!\p{L})mộ\s*số\s*[:.-]?\s*([\p{L}\d-]+)/iu)?.[1];
    if (plot) draft.plot = plot;
  }

  if (!draft.birthDate && !draft.deathDate) {
    // 1920 – 1988, with nothing beside it.
    const pair = lines.map((line) => /^\D{0,3}(\d{4})\s*[-–—]\s*(\d{4})\D{0,3}$/.exec(line)).find((found) => found && Number(found[1]) < Number(found[2]));
    if (pair) [, draft.birthDate, draft.deathDate] = pair;
  }
  if (!draft.fullName) {
    const fullName = lines.map(nameIn).find(Boolean);
    if (fullName) draft.fullName = asWritten(fullName);
  }

  return draft;
}
