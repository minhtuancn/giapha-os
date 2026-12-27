/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET as ipn } from "@/app/api/v1/payment/vnpay/ipn/route";
import { GET as vnpayReturn } from "@/app/api/v1/payment/vnpay/return/route";
import { getDb } from "@/lib/db";
import { createOrder } from "@/lib/payment/orders";
import { vnpaySecureHash } from "@/lib/payment/vnpay";
import { getPlan, getPlanTier } from "@/lib/plan";

// Payment confirmations against a real database; only VNPay itself is faked.

const PAYER = "c0000000-0000-4000-8000-0000000000a1";
const NEIGHBOUR = "c0000000-0000-4000-8000-0000000000b1";
const USER = "c0000000-0000-4000-8000-000000000001";
const SECRET = "test-hash-secret";
const PRICE = 199000;
const DAY = 24 * 3600 * 1000;

function signed(params: Record<string, string>, secret = SECRET) {
  const query = new URLSearchParams({ ...params, vnp_SecureHash: vnpaySecureHash(params, secret) });
  return new NextRequest(`http://localhost/api/v1/payment/vnpay/ipn?${query}`);
}
const paid = (orderRef: string, amount = PRICE) => ({
  vnp_TmnCode: "TEST0001",
  vnp_TxnRef: orderRef,
  vnp_Amount: String(amount * 100),
  vnp_OrderInfo: "Nang cap goi Pro",
  vnp_ResponseCode: "00",
  vnp_TransactionStatus: "00",
  vnp_TransactionNo: "14000001",
});
const confirm = async (request: NextRequest) => (await (await ipn(request)).json()).RspCode;
const newOrder = () =>
  createOrder({ familyId: PAYER, userId: USER, provider: "vnpay", amount: PRICE, currency: "VND" });
const daysLeft = async () => {
  const { expiresAt } = await getPlan(PAYER);
  return Math.round((new Date(expiresAt!).getTime() - Date.now()) / DAY);
};

describe("paying for Pro", () => {
  beforeEach(async () => {
    process.env.VNPAY_TMN_CODE = "TEST0001";
    process.env.VNPAY_HASH_SECRET = SECRET;
    for (const id of [PAYER, NEIGHBOUR]) {
      await getDb().from("subscriptions").delete().eq("family_id", id).execute();
      await getDb().from("payment_orders").delete().eq("family_id", id).execute();
      await getDb().from("families").delete().eq("id", id).execute();
      await getDb().from("families").insert({ id, name: id, slug: `pay-${id.slice(-2)}`, created_by: USER }).execute();
    }
    await getDb().from("family_settings").delete().eq("setting_key", "plan_tier").execute();
  });
  afterAll(async () => {
    delete process.env.VNPAY_TMN_CODE;
    delete process.env.VNPAY_HASH_SECRET;
    for (const id of [PAYER, NEIGHBOUR]) {
      await getDb().from("payment_orders").delete().eq("family_id", id).execute();
      await getDb().from("subscriptions").delete().eq("family_id", id).execute();
      await getDb().from("families").delete().eq("id", id).execute();
    }
  });

  it("gives a year to the family that paid, and to no other", async () => {
    expect(await confirm(signed(paid(await newOrder())))).toBe("00");
    expect(await getPlanTier(PAYER)).toBe("pro");
    expect(await daysLeft()).toBe(365);
    expect(await getPlanTier(NEIGHBOUR)).toBe("free");
  });

  it("counts one payment once, however often it is confirmed", async () => {
    const order = paid(await newOrder());
    const codes = await Promise.all([confirm(signed(order)), confirm(signed(order)), confirm(signed(order))]);
    expect(codes.sort()).toEqual(["00", "02", "02"]);
    await vnpayReturn(signed(order));
    expect(await daysLeft()).toBe(365);
  });

  it("adds a renewal to the time that is left", async () => {
    await confirm(signed(paid(await newOrder())));
    await confirm(signed(paid(await newOrder())));
    expect(await daysLeft()).toBe(730);
  });

  it("refuses a wrong amount, an unknown order and a wrong signature", async () => {
    const order = await newOrder();
    expect(await confirm(signed(paid(order, 1000)))).toBe("04");
    expect(await confirm(signed(paid("unknown")))).toBe("01");
    expect(await confirm(signed(paid(order), "guess"))).toBe("97");
    expect(await getPlanTier(PAYER)).toBe("free");
  });

  it("accepts nothing while VNPay is not configured", async () => {
    const order = await newOrder();
    process.env.VNPAY_HASH_SECRET = "";
    expect(await confirm(signed(paid(order), ""))).toBe("97");
    await vnpayReturn(signed(paid(order), ""));
    expect(await getPlanTier(PAYER)).toBe("free");
  });

  it("records a failed payment without upgrading", async () => {
    const order = await newOrder();
    expect(await confirm(signed({ ...paid(order), vnp_ResponseCode: "24", vnp_TransactionStatus: "02" }))).toBe("00");
    expect(await getPlanTier(PAYER)).toBe("free");
  });

  it("ends Pro when the year is over", async () => {
    await getDb()
      .from("subscriptions")
      .insert({ family_id: PAYER, plan: "pro", is_active: true, expires_at: new Date(Date.now() - DAY).toISOString() })
      .execute();
    expect(await getPlanTier(PAYER)).toBe("free");
  });

  it("keeps Pro without an end date when an administrator gave it", async () => {
    await getDb().from("subscriptions").insert({ family_id: PAYER, plan: "pro", is_active: true }).execute();
    await confirm(signed(paid(await newOrder())));
    expect(await getPlan(PAYER)).toEqual({ tier: "pro", expiresAt: null });
  });

  it("sends the payer back to their own family's plan page", async () => {
    const order = await newOrder();
    const done = await vnpayReturn(signed(paid(order)));
    expect(done.status).toBe(303);
    expect(done.headers.get("location")).toMatch(/\/dashboard\/plan\?payment=paid&family=pay-a1$/);
    const forged = await vnpayReturn(signed(paid("<script>"), "guess"));
    expect(forged.headers.get("location")).toMatch(/\/dashboard\/plan\?payment=failed$/);
  });
});
