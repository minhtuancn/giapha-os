import type { GraveOcrDraft } from "@/lib/ocr/types";

const labelPattern = /^(?:họ\s*tên|sinh|mất|nghĩa\s*trang|khu|mộ\s*số)\b/i;

function normalizeLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function getLabelValue(line: string, label: string): string | undefined {
  const match = line.match(new RegExp(`^${label}\\s*[:.-]?\\s*(.+)$`, "i"));
  return match?.[1]?.trim();
}

function extractDate(value: string | undefined): string | undefined {
  return value?.match(/\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}/)?.[0];
}

function isFullNameCandidate(line: string): boolean {
  const tokens = line.match(/\p{L}+/gu) ?? [];
  return (
    !labelPattern.test(line) &&
    !/\d/u.test(line) &&
    tokens.length >= 2 &&
    /[À-ỹ]/u.test(line) &&
    tokens.join(" ") === line
  );
}

export function extractGraveDetails(rawText: string): GraveOcrDraft {
  const lines = normalizeLines(rawText);
  const draft: GraveOcrDraft = {};

  for (const line of lines) {
    const fullName = getLabelValue(line, "họ\\s*tên");
    if (fullName) draft.fullName = fullName;

    const birthDate = extractDate(getLabelValue(line, "sinh"));
    if (birthDate) draft.birthDate = birthDate;

    const deathDate = extractDate(getLabelValue(line, "mất"));
    if (deathDate) draft.deathDate = deathDate;

    const cemetery = getLabelValue(line, "nghĩa\\s*trang");
    if (cemetery) draft.cemetery = cemetery;

    const section = line.match(/\bkhu\s*[:.-]?\s*([\p{L}\d]+)\b/iu)?.[1];
    if (section) draft.section = section;

    const plot = line.match(/\bmộ\s*số\s*[:.-]?\s*([\p{L}\d-]+)\b/iu)?.[1];
    if (plot) draft.plot = plot;
  }

  if (!draft.fullName) {
    const fullName = lines.find(isFullNameCandidate);
    if (fullName) draft.fullName = fullName;
  }

  return draft;
}
