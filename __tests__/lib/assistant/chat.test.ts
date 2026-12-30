/** @jest-environment node */
jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/assistant/providers", () => ({ complete: jest.fn() }));
import { ask, instructions } from "@/lib/assistant/chat";
import { outcomeOf, type Proposal } from "@/lib/assistant/proposals";
import { complete, type Provider } from "@/lib/assistant/providers";
import type { ToolContext } from "@/lib/assistant/tools";

const answers = complete as jest.Mock;
const context = { canEdit: false, hideLiving: false, proposals: [] } as unknown as ToolContext;

it("takes up an answer that broke off, and puts the parts together", async () => {
  answers.mockResolvedValueOnce({ turn: { role: "assistant", content: "Đời 1 có " }, tokens: 5, cut: true }).mockResolvedValueOnce({ turn: { role: "assistant", content: "hai người." }, tokens: 3 });
  expect(await ask({} as Provider, [{ role: "user", content: "Kể hết" }], context)).toEqual({ reply: "Đời 1 có hai người.", tokens: 8 });
  expect(answers.mock.calls[1][1].at(-2)).toMatchObject({ role: "assistant", content: "Đời 1 có " });
});

it("does not go on for ever", async () => {
  answers.mockReset().mockResolvedValue({ turn: { role: "assistant", content: "a" }, tokens: 1, cut: true });
  expect((await ask({} as Provider, [], context)).reply).toBe("aaa");
});

it("tells the model what can be corrected and what became of its suggestions", () => {
  const many = { id: "1", kind: "many", rows: [{ id: "a", name: "Trần Thị Kín" }], done: { person: null, saved: ["a"], undone: true } } as unknown as Proposal;
  const told = instructions({ family: "Nguyễn", canEdit: true, outcomes: [outcomeOf(many)] });
  expect(told).toContain("tôn giáo");
  expect(told).toContain("đã lưu rồi hoàn tác");
  expect(told).not.toContain("Kín");
});
