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

  it("reports config readiness", () => {
    process.env.VNPAY_TMN_CODE = "";
    process.env.VNPAY_HASH_SECRET = "";
    expect(isVnpayConfigured(getVnpayConfig())).toBe(false);
    process.env.VNPAY_TMN_CODE = TMN;
    process.env.VNPAY_HASH_SECRET = SECRET;
    expect(isVnpayConfigured(getVnpayConfig())).toBe(true);
  });
});
