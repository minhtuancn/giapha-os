/** @jest-environment node */
import sharp from "sharp";
import { familyModel } from "@/lib/assistant/own";
import { complete } from "@/lib/assistant/providers";
import { getFamilyOcrProvider } from "@/lib/ocr/getOcrProvider";
import { canReadHere } from "@/lib/ocr/providers/tesseract";
import { ReaderBusy, readStone } from "@/lib/ocr/readStone";

let config: { is_active: boolean } | null = null;
const here = jest.fn();
jest.mock("@/lib/db", () => ({ getDb: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: config }) }) }) }) }) }));
jest.mock("@/lib/assistant/own", () => ({ familyModel: jest.fn() }));
jest.mock("@/lib/assistant/providers", () => ({ complete: jest.fn(), recordUse: jest.fn() }));
jest.mock("@/lib/ocr/getOcrProvider", () => ({ getFamilyOcrProvider: jest.fn() }));
jest.mock("@/lib/ocr/providers/tesseract", () => ({
  canReadHere: jest.fn(),
  TesseractOcrProvider: class {
    recognize = here;
  },
}));

let photo: Buffer;
beforeAll(async () => {
  photo = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#222222" } }).jpeg().toBuffer();
});
beforeEach(() => {
  jest.clearAllMocks();
  config = null;
  jest.mocked(canReadHere).mockResolvedValue(true);
  jest.mocked(getFamilyOcrProvider).mockResolvedValue(null);
  jest.mocked(familyModel).mockResolvedValue(null);
  here.mockResolvedValue({ rawText: "Trần Văn Tám\n1930 - 1999" });
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

const NAMED = { fullName: "Trần Văn Tám", birthDate: "1930", deathDate: "1999" };

test("without a family only the program here reads", async () => {
  expect(await readStone(photo, "u", null)).toMatchObject({ suggested: NAMED });
  expect(familyModel).not.toHaveBeenCalled();
  jest.mocked(canReadHere).mockResolvedValue(false);
  expect(await readStone(photo, "u", null)).toBeNull();
  expect(await readStone(Buffer.from("no picture"), "u", null)).toBe("unreadable");
});

test("the model of the family reads first; one that cannot see leaves it to the program", async () => {
  jest.mocked(familyModel).mockResolvedValue({ url: "x", model: "m" } as never);
  jest.mocked(complete).mockResolvedValue({ turn: { role: "assistant", content: "LÊ THỊ CHÍN" }, tokens: 1 } as never);
  expect(await readStone(photo, "u", "f")).toMatchObject({ rawText: "LÊ THỊ CHÍN", suggested: { fullName: "Lê Thị Chín" } });
  expect(here).not.toHaveBeenCalled();
  jest.mocked(complete).mockResolvedValue({ turn: { role: "assistant", content: "KHONG." }, tokens: 1 } as never);
  expect(await readStone(photo, "u", "f")).toMatchObject({ suggested: NAMED });
  jest.mocked(complete).mockRejectedValue(new Error("no vision"));
  expect(await readStone(photo, "u", "f")).toMatchObject({ suggested: NAMED });
});

test("what the family chose is used, and switched off means off", async () => {
  jest.mocked(getFamilyOcrProvider).mockResolvedValue({ name: "google_vision", recognize: async () => ({ rawText: "Cụ bà Đỗ Thị Mười" }) } as never);
  expect(await readStone(photo, "u", "f")).toMatchObject({ suggested: { fullName: "Đỗ Thị Mười" } });
  config = { is_active: false };
  expect(await readStone(photo, "u", "f")).toBeNull();
});

test("readings stand in line one by one, and a long line is refused", async () => {
  let running = 0;
  here.mockImplementation(async () => {
    expect(++running).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 20));
    running--;
    return { rawText: "" };
  });
  const results = await Promise.allSettled(Array.from({ length: 6 }, () => readStone(photo, "u", null)));
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(4);
  expect(results.flatMap((result) => (result.status === "rejected" ? [result.reason instanceof ReaderBusy] : []))).toEqual([true, true]);
  await expect(readStone(photo, "u", null)).resolves.toMatchObject({ suggested: {} });
});
