/** @jest-environment node */
import { readJob, readWorker, stepFrom } from "@/lib/care/values";
import { BANKS, crc16, transferNote, vietQr } from "@/lib/pay/vietqr";

/** Reads a code back the way a banking app does. */
function read(code: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (let at = 0; at < code.length; ) {
    const length = Number(code.slice(at + 2, at + 4));
    fields[code.slice(at, at + 2)] = code.slice(at + 4, at + 4 + length);
    at += 4 + length;
  }
  return fields;
}

describe("VietQR", () => {
  it("closes with the checksum of the standard", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
  it("carries the bank, the account, the amount and plain words", () => {
    const code = vietQr({ bin: "970436", account: "0123456789", amount: 250000, note: "Chăm mộ Đoàn Văn Ninh, tháng Chạp" });
    const fields = read(code);
    expect(fields).toMatchObject({ "00": "01", "01": "12", "53": "704", "54": "250000", "58": "VN" });
    const account = read(fields["38"]);
    expect(account).toMatchObject({ "00": "A000000727", "02": "QRIBFTTA" });
    expect(read(account["01"])).toEqual({ "00": "970436", "01": "0123456789" });
    expect(read(fields["62"])["08"]).toBe("Cham mo Doan Van Ninh tha");
    expect(fields["63"]).toBe(crc16(code.slice(0, -4)));
  });
  it("leaves the amount to the payer when there is none", () => {
    expect(read(vietQr({ bin: "970436", account: "12345", amount: 0, note: "" }))).not.toHaveProperty("54");
  });
  it("keeps only what every bank takes, and each bank once", () => {
    expect(transferNote("  Mộ: “Ông Đỗ” & bà! ")).toBe("Mo Ong Do ba");
    expect(new Set(BANKS.map(([bin]) => bin)).size).toBe(BANKS.length);
  });
});

describe("care of graves", () => {
  it("takes a bank account whole or not at all", () => {
    expect(readWorker({ name: "  " })).toBe("name");
    expect(readWorker({ name: "Bác Tư", bankBin: "970436" })).toBe("bank");
    expect(readWorker({ name: "Bác Tư", bankBin: "999999", bankAccount: "123456" })).toBe("bank");
    expect(readWorker({ name: "Bác Tư", phone: "0912 345 678", bankBin: "970436", bankAccount: "0123 456 789" })).toMatchObject({ phone: "0912345678", bankAccount: "0123456789" });
  });
  it("asks for something to be done, at a price that can be", () => {
    expect(readJob({ services: ["dig"], note: "" })).toBeNull();
    expect(readJob({ services: ["clean"], price: -1 })).toBeNull();
    expect(readJob({ services: ["clean"], price: 1e12 })).toBeNull();
    expect(readJob({ services: ["photos", "clean", "clean"], price: "150000", dueOn: "2026-02-31" })).toMatchObject({ services: ["clean", "photos"], price: 150000, dueOn: null });
  });
  it("moves on only from where it may", () => {
    expect(stepFrom("accept", "offered")).toBe("accepted");
    expect(stepFrom("accept", "cancelled")).toBeNull();
    expect(stepFrom("report", "done")).toBeNull();
    expect(stepFrom("redo", "reported")).toBe("accepted");
    expect(stepFrom("cancel", "reported")).toBeNull();
    expect(stepFrom("confirm", "declined")).toBeNull();
  });
});
