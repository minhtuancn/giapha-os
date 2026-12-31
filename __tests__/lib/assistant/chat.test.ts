/** @jest-environment node */
jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/assistant/providers", () => ({ complete: jest.fn() }));
import { ask, forOutside, instructions, readQuestion } from "@/lib/assistant/chat";
import { withPicture } from "@/lib/assistant/picture";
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

it("gives one more go to a model that tells of a card it never made", async () => {
  const editor = { canEdit: true, hideLiving: false, proposals: [] } as unknown as ToolContext;
  answers.mockReset()
    .mockResolvedValueOnce({ turn: { role: "assistant", content: "Tôi đã đề nghị sửa, bạn bấm Lưu nhé." }, tokens: 1 })
    .mockResolvedValueOnce({ turn: { role: "assistant", content: "Chưa đề nghị được: chưa rõ là ai." }, tokens: 1 });
  expect((await ask({} as Provider, [{ role: "user", content: "Sửa địa chỉ" }], editor)).reply).toBe("Chưa đề nghị được: chưa rõ là ai.");
  expect(answers.mock.calls[1][1].at(-1)).toMatchObject({ role: "user", content: expect.stringContaining("chưa gọi công cụ") });
  // Somebody who may only read gets no such reminder.
  answers.mockReset().mockResolvedValueOnce({ turn: { role: "assistant", content: "Bạn bấm Lưu nhé." }, tokens: 1 });
  expect((await ask({} as Provider, [], context)).reply).toBe("Bạn bấm Lưu nhé.");
  expect(answers).toHaveBeenCalledTimes(1);
});

it("says what it can do from the tools it has", () => {
  const told = instructions({ family: "Nguyễn", canEdit: true, tools: ["find_person: Tìm người.", "propose_change: Sửa một người."] });
  expect(told).toContain("Bạn đang có 2 công cụ");
  expect(told).toContain("địa chỉ");
});

it("never tells an outside service what a picture said, and tells a model of ours to read it with care", () => {
  const asked = withPicture("Đây là trang gia phả", "Nguyễn Văn Sống, sinh 1990");
  expect(forOutside(asked)).not.toContain("Nguyễn Văn Sống");
  expect(forOutside(asked)).toContain("Đây là trang gia phả");
  expect(forOutside("Không có ảnh")).toBe("Không có ảnh");
  expect(instructions({ family: "Họ Nguyễn", canEdit: true })).toContain("[Chữ đọc từ ảnh]");
  // Also after a command, which is read from the words alone.
  const { command, message } = readQuestion(withPicture("/them", "Nguyễn Văn Sống, sinh 1990"), true);
  expect(command?.command).toBe("add");
  expect(forOutside(message)).not.toContain("Nguyễn Văn Sống");
  expect(message).toContain("Nguyễn Văn Sống");
});

it("passes the words on as they come, and takes back those said before looking something up", async () => {
  const told = { text: jest.fn(), reset: jest.fn() };
  answers
    .mockReset()
    .mockResolvedValueOnce({ turn: { role: "assistant", content: "Để tôi tìm.", tool_calls: [{ id: "1", type: "function", function: { name: "nope", arguments: "{}" } }] }, tokens: 1 })
    .mockResolvedValueOnce({ turn: { role: "assistant", content: "Không thấy." }, tokens: 1 });
  expect((await ask({} as Provider, [], context, undefined, told)).reply).toBe("Không thấy.");
  expect(answers.mock.calls[0][3]).toBe(told.text);
  expect(told.reset).toHaveBeenCalledTimes(1);
});
