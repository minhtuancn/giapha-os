import { z } from "zod";
import type { chartsOf } from "./charts";
import type { Finding } from "./checks";
import type { familyStats } from "./family";

const count = z.number().int().min(0).max(1_000_000);
const average = z.number().min(0).max(200).nullable();
const perGeneration = z.array(z.object({ generation: z.number().int().min(-50).max(200), average: z.number().min(0).max(200), people: count })).max(60);

/** The numbers of a family the assistant is asked about: never a name, a date or anything typed by someone. */
export const Facts = z.object({
  total: count,
  men: count,
  women: count,
  living: count,
  deceased: count,
  generations: count,
  couples: count,
  inLaws: count,
  branches: count,
  averageAge: average,
  averageLifespan: average,
  oldestLivingAge: average,
  children: count,
  teens: count,
  young: count,
  elders: count,
  unmarriedAdults: count,
  livingAloneOver40: count,
  notLinked: count,
  noBirthYear: count,
  noDeathDay: count,
  lifespanByGeneration: perGeneration,
  childrenByGeneration: perGeneration,
  decades: z.array(z.object({ decade: z.number().int().min(0).max(3000), born: count, died: count })).max(40),
  memorialMonths: z.array(count).length(12),
  oddRecords: z.partialRecord(z.enum(["childBeforeParent", "youngParent", "deathBeforeBirth", "veryOld", "inFuture"]), count),
});
export type Facts = z.infer<typeof Facts>;

/**
 * An age a person can have lived. A record outside it (born in the future, or
 * "living" for two hundred years) is left out here and counted in oddRecords,
 * so the model can still say what to fix.
 */
const LONGEST_LIFE = 130;
const lived = (age: number | null | undefined) => (typeof age === "number" && Number.isFinite(age) && age >= 0 && age <= LONGEST_LIFE ? age : null);
const inGenerations = <T extends { generation: number }>(rows: T[]) => rows.filter(({ generation }) => Number.isInteger(generation) && generation >= -50 && generation <= 200);
const livedRows = <T extends { generation: number; average: number }>(rows: T[]) => inGenerations(rows).filter((row) => lived(row.average) !== null).slice(0, 60);

/** What the statistics page shows, as numbers only. */
export function factsOf(stats: ReturnType<typeof familyStats>, charts: ReturnType<typeof chartsOf>, findings: Finding[], year: number): Facts {
  const odd: Facts["oddRecords"] = {};
  for (const { key } of findings) odd[key] = (odd[key] ?? 0) + 1;
  return {
    total: stats.total,
    men: stats.male,
    women: stats.female,
    living: stats.total - stats.deceased,
    deceased: stats.deceased,
    generations: stats.generationCount,
    couples: stats.coupleCount,
    inLaws: stats.daughtersInLaw + stats.sonsInLaw,
    branches: stats.branchBreakdown.length,
    averageAge: lived(charts.averageAge),
    averageLifespan: lived(stats.averageLifespan),
    oldestLivingAge: stats.oldestLiving?.birth_year ? lived(year - stats.oldestLiving.birth_year) : null,
    children: stats.children0_10,
    teens: stats.teens11_17,
    young: stats.youth18_30,
    elders: stats.elderlyOver70,
    unmarriedAdults: stats.unmarriedAdults.length,
    livingAloneOver40: stats.lonelyOver40.length,
    notLinked: stats.isolatedPersons.length,
    noBirthYear: stats.missingBirthYear.length,
    noDeathDay: stats.missingDeathDay.length,
    lifespanByGeneration: livedRows(charts.lifespans),
    childrenByGeneration: inGenerations(charts.childrenPerParent).filter(({ average }) => average <= 200).slice(0, 60),
    decades: charts.decades.filter(({ label }) => Number(label) >= 0 && Number(label) <= 3000).slice(-40).map(({ label, values: [born, died] }) => ({ decade: Number(label), born, died })),
    memorialMonths: charts.memorialMonths,
    oddRecords: odd,
  };
}

/** The question for the model: the numbers, said plainly, and what to make of them. */
export function insightPrompt(facts: Facts, language: string): { system: string; user: string } {
  const lines = [
    `Số người: ${facts.total} (nam ${facts.men}, nữ ${facts.women}); còn sống ${facts.living}, đã mất ${facts.deceased}; ${facts.generations} đời; ${facts.couples} cặp vợ chồng; ${facts.inLaws} dâu rể; ${facts.branches} chi.`,
    facts.averageAge !== null && `Tuổi trung bình người còn sống: ${facts.averageAge}.`,
    facts.averageLifespan !== null && `Tuổi thọ trung bình người đã mất: ${facts.averageLifespan}.`,
    facts.oldestLivingAge !== null && `Người cao tuổi nhất còn sống: ${facts.oldestLivingAge} tuổi.`,
    `Còn sống theo lứa tuổi: dưới 11 tuổi ${facts.children}, 11 đến 17 tuổi ${facts.teens}, 18 đến 30 tuổi ${facts.young}, trên 70 tuổi ${facts.elders}.`,
    `Người lớn chưa ghi vợ chồng: ${facts.unmarriedAdults}; trên 40 tuổi sống một mình: ${facts.livingAloneOver40}.`,
    `Dữ liệu còn thiếu: ${facts.notLinked} người chưa nối với ai, ${facts.noBirthYear} người chưa có năm sinh, ${facts.noDeathDay} người đã mất chưa có ngày mất.`,
    facts.lifespanByGeneration.length > 0 && `Tuổi thọ trung bình theo đời: ${facts.lifespanByGeneration.map((row) => `đời ${row.generation} ${row.average} (${row.people} người)`).join("; ")}.`,
    facts.childrenByGeneration.length > 0 && `Số con trung bình mỗi người làm cha mẹ theo đời: ${facts.childrenByGeneration.map((row) => `đời ${row.generation} ${row.average}`).join("; ")}.`,
    facts.decades.length > 0 && `Sinh và mất theo thập kỷ: ${facts.decades.map((row) => `${row.decade}: sinh ${row.born}, mất ${row.died}`).join("; ")}.`,
    facts.memorialMonths.some(Boolean) && `Số ngày giỗ theo tháng âm lịch 1 đến 12: ${facts.memorialMonths.join(", ")}.`,
    Object.keys(facts.oddRecords).length > 0 &&
      `Hồ sơ có thể ghi sai: ${Object.entries(facts.oddRecords)
        .map(([key, value]) => `${{ childBeforeParent: "con sinh trước cha mẹ", youngParent: "cha mẹ quá trẻ", deathBeforeBirth: "năm mất trước năm sinh", veryOld: "còn sống quá 110 tuổi", inFuture: "năm ở tương lai" }[key]} ${value}`)
        .join(", ")}.`,
  ].filter(Boolean);
  return {
    system: `Bạn giúp một dòng họ hiểu số liệu gia phả của mình. Viết bằng ${language}, thân thiện, dễ hiểu, 150 đến 260 từ, không dùng bảng hay ký hiệu markdown ngoài gạch đầu dòng "- ". Viết ba phần ngắn, mỗi phần mở bằng một dòng tiêu đề: điều nổi bật, điều cần chú ý, việc nên làm. Chỉ dựa vào số liệu được cho, không đoán thêm và không bịa tên người. Điều cần chú ý ưu tiên dữ liệu thiếu hoặc có thể ghi sai. Việc nên làm phải cụ thể và làm được trong phần mềm gia phả, như bổ sung năm sinh, nối người chưa nối, ghi ngày giỗ, chuẩn bị mừng thọ cho người cao tuổi, gặp mặt con cháu. Không bình luận chuyện riêng như lý do chưa lập gia đình.`,
    user: lines.join("\n"),
  };
}
