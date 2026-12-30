import { incomeByMonth, type PaidOrder, referrers } from "@/lib/payment/report";
import { csvLine, readReceiver, readSupport, receiptNumber, transferWords } from "@/lib/payment/values";

const paid = (paid_at: string, amount: number, more: Partial<PaidOrder> = {}): PaidOrder => ({ status: "paid", currency: "VND", plan: "pro", amount, paid_at, ...more });

it("adds up what arrived by month in Viet Nam", () => {
  const { months, thisMonth, thisYear } = incomeByMonth(
    [
      // Already January in Viet Nam.
      paid("2026-12-31T18:00:00Z", 199_000),
      paid("2026-12-31T16:00:00Z", 100_000, { plan: "support" }),
      paid("2027-01-05T02:00:00Z", 50_000, { plan: "support" }),
      paid("2025-01-05T02:00:00Z", 7),
      paid("2027-01-05T02:00:00Z", 5000, { currency: "CNY" }),
      paid("2027-01-05T02:00:00Z", 9, { status: "pending" }),
    ],
    new Date("2027-01-10T00:00:00Z"),
  );
  expect(months).toHaveLength(12);
  expect(months[0].month).toBe("2026-02");
  expect(months.slice(-2)).toEqual([
    { month: "2026-12", plans: 0, support: 100_000 },
    { month: "2027-01", plans: 199_000, support: 50_000 },
  ]);
  expect([thisMonth, thisYear]).toEqual([249_000, 249_000]);
});

it("counts who brought whom, what they made and paid", () => {
  const profiles = [
    { id: "a", full_name: "An", referred_by: null },
    { id: "b", full_name: "Bình", referred_by: "a" },
    { id: "c", full_name: "Chi", referred_by: "a" },
    { id: "d", full_name: "Dung", referred_by: "b" },
  ];
  const orders = [{ ...paid("2027-01-05T02:00:00Z", 199_000), created_by: "c" }, { ...paid("2027-01-05T02:00:00Z", 1), created_by: "a" }];
  expect(referrers(profiles, [{ created_by: "b" }, { created_by: "a" }], orders)).toEqual([
    { id: "a", name: "An", people: 2, families: 1, paid: 199_000 },
    { id: "b", name: "Bình", people: 1, families: 0, paid: 0 },
  ]);
});

it("takes a bank account whole, or none", () => {
  const whole = { bankBin: "970436", bankAccount: "0011 0012-345", bankHolder: "NGUYEN VAN A", contact: "" };
  expect(readReceiver(whole)).toEqual({ ...whole, bankAccount: "00110012345" });
  expect(readReceiver({})).toMatchObject({ bankAccount: "" });
  expect(readReceiver({ ...whole, bankBin: "999999" })).toBeNull();
  expect(readReceiver({ ...whole, bankHolder: "" })).toBeNull();
  expect(readReceiver({ ...whole, bankAccount: "" })).toBeNull();
});

it("takes sensible support only", () => {
  expect(readSupport({ amount: 50_000, note: "  Cảm\nơn ", name: " Bà  Năm " })).toEqual({ amount: 50_000, note: "Cảm ơn", name: "Bà Năm" });
  for (const amount of [9_999, 100_000_001, 10_000.5, "x", undefined]) expect(readSupport({ amount })).toBeNull();
});

it("writes what is found again in the bank account, and a table no spreadsheet runs", () => {
  expect(transferWords("ab12cd34ef")).toBe("GTS AB12CD34");
  expect(receiptNumber("ab12cd34ef", "2027-01-05T02:00:00Z")).toBe("2027-AB12CD34");
  expect(csvLine(["=1+1", 'nói "vâng"', 5])).toBe(`"'=1+1","nói ""vâng""","5"`);
});
