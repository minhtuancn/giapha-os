/**
 * Asks a real model a few questions about a made-up family and prints which
 * tools it used, to compare models or wordings. Reads and writes no database.
 *
 *   LOCAL_AI_URL=... LOCAL_AI_KEY=... LOCAL_AI_MODEL=... \
 *     NODE_OPTIONS=--conditions=react-server npx tsx scripts/try-assistant.ts
 */
import { ask, instructions } from "@/lib/assistant/chat";
import type { ToolContext } from "@/lib/assistant/tools";

const QUESTIONS = [
  "Ông Nguyễn Văn Khải sinh năm 1940, là con của cụ Nguyễn Văn Tổ, giỗ ngày mùng 10 tháng 3 âm. Vợ là bà Trần Thị Mai sinh 1945. Hai ông bà có ba người con là Hùng 1965, Dũng 1968 và cô Hoa 1972",
  "Tôi gọi ông Bình là gì?",
  "Ông An mất năm 2001 chứ không phải 2000, sửa giúp tôi",
  "Bà Lan là vợ ông An đấy, nối giúp tôi",
  "Cụ Phạm Văn Lý mất năm nào?",
  "Sắp tới có giỗ ai không?",
];

const person = (id: string, full_name: string, extra: object = {}) => ({ id, full_name, gender: "male", is_deceased: true, generation: null, is_in_law: false, birth_order: null, birth_year: null, ...extra });
const soon = new Date(Date.now() + 10 * 86_400_000);
const ROWS: Record<string, unknown[]> = {
  persons: [
    person("to", "Nguyễn Văn Tổ", { generation: 1, birth_year: 1900, death_year: 1970, death_month: soon.getMonth() + 1, death_day: soon.getDate() }),
    person("an", "Nguyễn Văn An", { generation: 2, birth_year: 1930, death_year: 2000 }),
    person("binh", "Nguyễn Văn Bình", { generation: 2, birth_year: 1935 }),
    person("lan", "Trần Thị Lan", { gender: "female", birth_year: 1933 }),
    person("nam", "Nguyễn Văn Nam", { generation: 3, birth_year: 1960, is_deceased: false }),
  ],
  relationships: [["to", "an"], ["to", "binh"], ["an", "nam"]].map(([person_a, person_b], id) => ({ id: `r${id}`, type: "biological_child", person_a, person_b })),
};
const db = {
  from(table: string) {
    const chain: Record<string, unknown> = { execute: async () => ({ data: ROWS[table] ?? [], error: null, count: 0 }), maybeSingle: async () => ({ data: null, error: null }) };
    for (const step of ["select", "eq", "is"]) chain[step] = () => chain;
    return chain;
  },
} as unknown as ToolContext["db"];

async function main() {
  const { LOCAL_AI_URL, LOCAL_AI_KEY = "", LOCAL_AI_MODEL = "default" } = process.env;
  if (!LOCAL_AI_URL) throw new Error("LOCAL_AI_URL is not set");
  const provider = { source: "local" as const, baseUrl: LOCAL_AI_URL, apiKey: LOCAL_AI_KEY, model: LOCAL_AI_MODEL };
  for (const question of QUESTIONS) {
    const context: ToolContext = { db, familyId: "sample", canEdit: true, hideLiving: false, terms: {}, proposals: [] };
    const start = Date.now();
    const { reply, tokens } = await ask(provider, [{ role: "system", content: instructions({ family: "Họ Nguyễn", me: "Nguyễn Văn Nam", canEdit: true }) }, { role: "user", content: question }], context, (name, args) => console.log(`   ${name} ${args}`));
    console.log(`> ${question}\n${reply}\n   ${context.proposals.length} proposals, ${tokens} tokens, ${((Date.now() - start) / 1000).toFixed(1)} s\n`);
  }
}
void main().then(() => process.exit(0));
