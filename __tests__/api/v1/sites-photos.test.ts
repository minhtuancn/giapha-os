/** @jest-environment node */
import sharp from "sharp";
import { POST } from "@/app/api/v1/sites/[siteId]/photos/route";
import { POST as READ } from "@/app/api/v1/sites/stone/route";
import { readStone, ReaderBusy } from "@/lib/ocr/readStone";
import { contribute, decidersOf, dropPhoto, getSite } from "@/lib/sites/server";
import { verifyAuth } from "@/utils/api/auth";

const upload = jest.fn();
jest.mock("@/lib/storage", () => ({ getStorage: () => ({ upload }) }));
jest.mock("@/lib/sites/server", () => ({ contribute: jest.fn(), decidersOf: jest.fn(), dropPhoto: jest.fn(), getSite: jest.fn() }));
jest.mock("@/lib/ocr/readStone", () => ({ readStone: jest.fn(), ReaderBusy: class extends Error {} }));
jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/utils/api/rateLimit", () => ({ checkRateLimit: () => ({ allowed: true }), getClientIp: () => "127.0.0.1" }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const request = (fields: Record<string, string | Blob>) => {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return new Request("http://localhost/api", { method: "POST", body }) as never;
};
const send = (fields: Record<string, string | Blob>) => POST(request(fields), { params: Promise.resolve({ siteId: "site" }) });
let picture: File;

beforeAll(async () => {
  picture = new File([new Uint8Array(await sharp({ create: { width: 90, height: 60, channels: 3, background: "#777777" } }).jpeg().toBuffer())], "a.jpg", { type: "image/jpeg" });
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u", userRole: "member", familyId: "f" } as never);
  jest.mocked(decidersOf).mockResolvedValue({ userId: "u" } as never);
  jest.mocked(getSite).mockResolvedValue({ id: "site" } as never);
  jest.mocked(contribute).mockResolvedValue({ ok: true, applied: false, siteId: null, id: "p" });
  upload.mockResolvedValue({ url: "/uploads/grave-photos/x.jpg" });
});

test("a photo is stored and sent for approval with what was said about it", async () => {
  const response = await send({ file: picture, panorama: "false", caption: "Cổng", lat: "20.1", lng: "106.4", takenOn: "2026-04-05" });
  expect([response.status, await response.json()]).toEqual([201, { ok: true, applied: false }]);
  expect(upload).toHaveBeenCalledWith("grave-photos", expect.stringMatching(/^sites\/site\/[\w-]{36}\.jpg$/), expect.any(Buffer));
  expect(contribute).toHaveBeenCalledWith({ userId: "u" }, { kind: "photo", siteId: "site", values: { url: "/uploads/grave-photos/x.jpg", panorama: false, caption: "Cổng", lat: 20.1, lng: 106.4, takenOn: "2026-04-05", graveId: null } });
});

test("what is no picture, no whole view or for no cemetery is not stored", async () => {
  expect(await (await send({ file: new File(["<svg/>"], "a.jpg", { type: "image/jpeg" }) })).json()).toEqual({ ok: false, error: "noPicture" });
  expect(await (await send({ file: picture, panorama: "true" })).json()).toEqual({ ok: false, error: "notWhole" });
  jest.mocked(getSite).mockResolvedValue(null);
  expect((await send({ file: picture })).status).toBe(404);
  jest.mocked(decidersOf).mockResolvedValue(null);
  expect((await send({ file: picture })).status).toBe(401);
  expect(upload).not.toHaveBeenCalled();
});

test("the file of a photo that is not taken is thrown away again", async () => {
  jest.mocked(contribute).mockResolvedValue({ ok: false, error: "tooMany" });
  expect((await send({ file: picture })).status).toBe(429);
  jest.mocked(contribute).mockRejectedValue(new Error("down"));
  expect((await send({ file: picture })).status).toBe(500);
  expect(dropPhoto).toHaveBeenCalledTimes(2);
});

test("anyone signed in may have a stone read, only editors with what the family pays for", async () => {
  jest.mocked(readStone).mockResolvedValue({ rawText: "A", suggested: {} });
  expect((await READ(request({ file: picture }))).status).toBe(200);
  expect(readStone).toHaveBeenLastCalledWith(expect.any(Buffer), "u", null);
  jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u", userRole: "editor", familyId: "f" } as never);
  await READ(request({ file: picture }));
  expect(readStone).toHaveBeenLastCalledWith(expect.any(Buffer), "u", "f");
  jest.mocked(readStone).mockRejectedValue(new ReaderBusy());
  expect((await READ(request({ file: picture }))).status).toBe(429);
  jest.mocked(readStone).mockResolvedValue(null);
  expect((await READ(request({ file: picture }))).status).toBe(503);
  jest.mocked(verifyAuth).mockResolvedValue({ valid: false } as never);
  expect((await READ(request({ file: picture }))).status).toBe(401);
});
