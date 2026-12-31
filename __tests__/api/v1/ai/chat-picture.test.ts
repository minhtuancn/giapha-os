/** @jest-environment node */
import { makeMockDb, makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ requireFamilyContext: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/assistant/chat", () => ({ answer: jest.fn(), AssistantError: class extends Error {} }));
jest.mock("@/lib/ocr/readStone", () => ({ readLetters: jest.fn(), ReaderBusy: class extends Error {} }));
jest.mock("next-intl/server", () => ({ getTranslations: jest.fn(async () => (key: string) => key) }));

import { POST } from "@/app/api/v1/ai/chat/route";
import { answer } from "@/lib/assistant/chat";
import { PICTURE_MARK } from "@/lib/assistant/picture";
import { getDb } from "@/lib/db";
import { readLetters, ReaderBusy } from "@/lib/ocr/readStone";
import { requireFamilyContext } from "@/utils/api/auth";

const JPEG = `data:image/jpeg;base64,${Buffer.from("not really a jpeg").toString("base64")}`;
const post = (body: Record<string, unknown>) => POST(makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", body) as never);
let db: ReturnType<typeof makeMockDb>;

beforeEach(() => {
  jest.clearAllMocks();
  db = makeMockDb();
  jest.mocked(getDb).mockReturnValue(db as never);
  db._chain.single.mockResolvedValue({ data: { id: "talk" }, error: undefined });
  jest.mocked(requireFamilyContext).mockResolvedValue({ familyId: "f1", auth: { valid: true, userId: `u${Math.random()}`, userRole: "editor", familyId: "f1" } } as never);
  jest.mocked(answer).mockResolvedValue({ reply: "Ảnh có hai người.", proposals: [], source: "own", left: null });
});

describe("a picture sent to the assistant", () => {
  it("is read first, and what it says goes with the question and is kept with it", async () => {
    jest.mocked(readLetters).mockResolvedValue("Đời thứ nhất: Nguyễn Văn Tổ");
    const response = await post({ message: "Đây là trang gia phả", picture: JPEG });
    expect(response.status).toBe(200);
    expect(readLetters).toHaveBeenCalledWith(expect.any(Buffer), expect.any(String), "f1", "page");
    const asked = `Đây là trang gia phả${PICTURE_MARK}Đời thứ nhất: Nguyễn Văn Tổ`;
    expect(jest.mocked(answer).mock.calls[0][0].message).toBe(asked);
    expect((await response.json()).asked).toBe(asked);
    expect(db._chain.insert).toHaveBeenCalledWith(expect.objectContaining({ title: "Đây là trang gia phả" }));
    expect(db._chain.insert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ role: "user", content: asked })]));
  });

  it("is read without what the family pays for when the reader may not edit", async () => {
    jest.mocked(requireFamilyContext).mockResolvedValue({ familyId: "f1", auth: { valid: true, userId: "viewer", userRole: "viewer", familyId: "f1" } } as never);
    jest.mocked(readLetters).mockResolvedValue("chữ");
    expect((await post({ picture: JPEG })).status).toBe(200);
    expect(readLetters).toHaveBeenCalledWith(expect.any(Buffer), "viewer", null, "page");
  });

  it("may come without words", async () => {
    jest.mocked(readLetters).mockResolvedValue("");
    expect((await post({ picture: JPEG })).status).toBe(200);
    expect(jest.mocked(answer).mock.calls[0][0].message).toBe(`pictureAsk${PICTURE_MARK}(không đọc được chữ nào)`);
  });

  it("is refused when it is no picture, cannot be opened or nothing can read it", async () => {
    expect((await post({ message: "x", picture: "data:text/html;base64,PGI+" })).status).toBe(400);
    expect((await post({ message: "x", picture: "a".repeat(10) })).status).toBe(400);
    jest.mocked(readLetters).mockResolvedValueOnce("unreadable");
    expect(await (await post({ picture: JPEG })).json()).toMatchObject({ code: "PICTURE_UNREADABLE" });
    jest.mocked(readLetters).mockResolvedValueOnce(null);
    expect(await (await post({ picture: JPEG })).json()).toMatchObject({ code: "NO_READER" });
    jest.mocked(readLetters).mockRejectedValueOnce(new ReaderBusy());
    expect(await (await post({ picture: JPEG })).json()).toMatchObject({ code: "READER_BUSY" });
    expect(answer).not.toHaveBeenCalled();
  });
});

describe("an answer that shows as it is written", () => {
  it("comes as lines: the words, a take-back, then the whole answer", async () => {
    jest.mocked(answer).mockImplementation(async ({ told }) => {
      told?.text("Để tôi xem");
      told?.reset();
      told?.text("Ông Tổ ");
      told?.text("sinh năm 1820.");
      return { reply: "Ông Tổ sinh năm 1820.", proposals: [], source: "own", left: null };
    });
    const response = await post({ message: "Ông Tổ sinh năm nào?", stream: true });
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    const lines = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
    expect(lines.map(({ type }) => type)).toEqual(["text", "reset", "text", "text", "done"]);
    expect(lines.at(-1)).toMatchObject({ reply: "Ông Tổ sinh năm 1820.", conversation_id: "talk", asked: "Ông Tổ sinh năm nào?" });
  });

  it("ends with the reason when no model answers", async () => {
    const { AssistantError } = jest.requireMock("@/lib/assistant/chat");
    jest.mocked(answer).mockRejectedValue(Object.assign(new AssistantError("unavailable"), { code: "unavailable", message: "unavailable" }));
    const lines = (await (await post({ message: "Chào", stream: true })).text()).trim().split("\n").map((line) => JSON.parse(line));
    expect(lines).toEqual([{ type: "error", error: "unavailable", code: "UNAVAILABLE", status: 502 }]);
  });
});
