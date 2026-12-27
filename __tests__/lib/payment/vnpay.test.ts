import { createHmac } from "crypto";
import {
  vnpaySecureHash,
  buildVnpayPaymentUrl,
  verifyVnpayCallback,
  getVnpayConfig,
  isVnpayConfigured,
} from "@/lib/payment/vnpay";

const SECRET = "DEMO_HASH_SECRET_1234567890";
const TMN = "DEMOVNPAY01";

describe("VNPay library", () => {
  const origTmn = process.env.VNPAY_TMN_CODE;
  const origSecret = process.env.VNPAY_HASH_SECRET;

  beforeAll(() => {
    process.env.VNPAY_TMN_CODE = TMN;
    process.env.VNPAY_HASH_SECRET = SECRET;
  });

  afterAll(() => {
    process.env.VNPAY_TMN_CODE = origTmn;
    process.env.VNPAY_HASH_SECRET = origSecret;
  });

  it("produces a deterministic HMAC-SHA512 hash", () => {
    const params = { vnp_Version: "2.1.0", vnp_TmnCode: TMN, vnp_Amount: "19900000" };
    const h1 = vnpaySecureHash(params, SECRET);
    const h2 = vnpaySecureHash(params, SECRET);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{128}$/); // sha512 hex
  });

  it("changes the hash when a param changes", () => {
    const base = { vnp_Version: "2.1.0", vnp_TmnCode: TMN, vnp_Amount: "1000" };
    const h1 = vnpaySecureHash(base, SECRET);
    const h2 = vnpaySecureHash({ ...base, vnp_Amount: "2000" }, SECRET);
    expect(h1).not.toBe(h2);
  });

  it("builds a payment URL with the expected fields", () => {
    const { url, params, secureHash } = buildVnpayPaymentUrl({
      amountVnd: 199000,
      orderInfo: "Test",
      orderRef: "fam-1:pro:1",
      locale: "vn",
    });
    expect(params.vnp_TmnCode).toBe(TMN);
    expect(params.vnp_Amount).toBe("19900000"); // x100
    expect(params.vnp_OrderType).toBe("other");
    expect(params.vnp_CurrCode).toBe("VND");
    expect(params.vnp_ReturnUrl).toContain("/api/v1/payment/vnpay/return");
    expect(url).toContain("sandbox.vnpayment.vn");
    expect(secureHash).toMatch(/^[0-9a-f]{128}$/);
  });

  it("verifies a callback signature and rejects tampering", () => {
    const { params, secureHash } = buildVnpayPaymentUrl({
      amountVnd: 50000,
      orderInfo: "Verify",
      orderRef: "fam-9:pro:9",
    });
    const valid = verifyVnpayCallback({ ...params, vnp_SecureHash: secureHash }, SECRET);
    expect(valid).toBe(true);

    const tampered = verifyVnpayCallback(
      { ...params, vnp_SecureHash: secureHash, vnp_Amount: "1" },
      SECRET,
    );
    expect(tampered).toBe(false);
  });

  it("signs the encoded values, as VNPay does", () => {
    const { url, secureHash } = buildVnpayPaymentUrl({ amountVnd: 1000, orderInfo: "Nang cap goi", orderRef: "r1" });
    const query = url.split("?")[1].split("&").filter((pair) => !pair.startsWith("vnp_SecureHash=")).sort().join("&");
    expect(query).toContain("vnp_OrderInfo=Nang+cap+goi");
    expect(secureHash).toBe(createHmac("sha512", SECRET).update(query).digest("hex"));
  });

  it("gives the time in Vietnam and a quarter of an hour to pay", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-31T18:30:00Z"));
    const { params } = buildVnpayPaymentUrl({ amountVnd: 1000, orderInfo: "x", orderRef: "r1" });
    jest.useRealTimers();
    expect(params.vnp_CreateDate).toBe("20270101013000");
    expect(params.vnp_ExpireDate).toBe("20270101014500");
  });

  it("accepts no signature made with an empty secret", () => {
    const params = { vnp_TxnRef: "r1", vnp_ResponseCode: "00" };
    expect(verifyVnpayCallback({ ...params, vnp_SecureHash: vnpaySecureHash(params, "") }, "")).toBe(false);
  });

  it("reports config readiness", () => {
    process.env.VNPAY_TMN_CODE = "";
    process.env.VNPAY_HASH_SECRET = "";
    expect(isVnpayConfigured(getVnpayConfig())).toBe(false);
    process.env.VNPAY_TMN_CODE = TMN;
    process.env.VNPAY_HASH_SECRET = SECRET;
    expect(isVnpayConfigured(getVnpayConfig())).toBe(true);
  });
});
