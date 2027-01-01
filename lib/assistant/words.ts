import { toPlain } from "@/utils/plain";

export const FAITH_NAMES = ["buddhist", "catholic", "protestant", "islam", "cao_dai", "hoa_hao", "none", "other"] as const;
type FaithName = (typeof FAITH_NAMES)[number];

/** For the model, in the words of a genealogy. */
export const SPOKEN_FAITH: Record<string, string> = { buddhist: "Phật giáo", catholic: "Công giáo", protestant: "Tin Lành", islam: "Hồi giáo", cao_dai: "Cao Đài", hoa_hao: "Hòa Hảo", none: "không theo tôn giáo", other: "tôn giáo khác" };

/** How people, and models, write the religions. */
const SPOKEN: Record<FaithName, string[]> = {
  buddhist: ["phat giao", "dao phat", "phat", "buddhism"],
  catholic: ["cong giao", "thien chua giao", "thien chua", "dao thien chua", "dao cong giao", "dao chua", "catholicism"],
  protestant: ["tin lanh", "dao tin lanh", "protestantism"],
  islam: ["hoi giao", "dao hoi", "muslim"],
  cao_dai: ["cao dai", "dao cao dai"],
  hoa_hao: ["hoa hao", "phat giao hoa hao", "dao hoa hao"],
  none: ["khong", "khong ton giao", "khong theo dao", "khong theo ton giao", "luong", "ben luong"],
  other: ["khac", "ton giao khac"],
};

export function faithOf(text: string): FaithName | null {
  const plain = toPlain(text).trim().replace(/\s+/g, " ");
  return FAITH_NAMES.find((name) => name === plain || SPOKEN[name].includes(plain)) ?? null;
}

/** Words that say a faith is not known: a model puts them where no faith is meant. */
const UNKNOWN = new Set(["khong ro", "chua ro", "chua ghi", "chua biet", "unknown", "n/a", "na", "-", "trong", "de trong", "null", "undefined"]);
export const isUnknownFaith = (text: string) => !text.trim() || UNKNOWN.has(toPlain(text).trim().replace(/\s+/g, " "));
