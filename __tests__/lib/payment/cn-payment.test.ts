import {
  alipaySign,
  alipayVerify,
  buildSignString,
  buildAlipayPayUrl,
  verifyAlipayCallback,
  getAlipayConfig,
  isAlipayConfigured,
} from "@/lib/payment/alipay";
import {
  wechatAuthHeader,
  wechatVerifyCallback,
  wechatDecryptResource,
  getWechatConfig,
  isWechatConfigured,
} from "@/lib/payment/wechat";
import { createCipheriv } from "crypto";

const PRIV = "-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQDV38hZjzmKnIat\nZAPJPcYXeHhMTC+pEv91OpSBN612IBpd5mTkk604HnmcOU0gWxLsQjWG6IkAAGSs\nkqLkB7ZGgbrxu+jK9nQtYmwc/o/Dr2lwm3qz+oByKtI1BQ+u5vzJF0zAxvRM6qDv\nBHw0uM7k42oNP7RcDuepl3V0WoQcYYyzOezg2YAd1ZN2wQV3Y1b5Tgl3hap/nAVK\n0e28qDB/clPN7ovUNeUPXT05zw1WHMEk2xdpwqrM54y9cfrFN1fB6Ho6uQC+wnTG\n3HFDFMbjCoCKrbDeHSKSuT4bOXMrEhPRMaIVPpoCvkfxvE13YcT9ewqdKZXIQIo6\n26RcbF5vAgMBAAECggEAHL43fHnNf5MWXSUiMSCBMn75Q9+/+Vaunar4HFRG6/zX\n2PjGucVzCSYSApcyMKqsughn4y/11tnhWHlYijwobgSvWB+Ajg5d11+b11sK0n9i\nNJpgp4wp8633lDKQRK7nGCtudZYHbR2MmrLH8oSdIZEX8Uc3eQvJFzdeDKYW4oKm\nu+l0wRYQDRHaj2rK3tRjkC/QXQy3wsnJSFzGxW0UPJKbrhvPEW76wwypMUmszSTU\nXJ06YAPk++rd78Emd+U6PtzOFduxEk1lwvqU3BY6xr1dlQxl+EqLUvLcSC9ggKds\npxw7oWbNedzICnd9+qapHL/8ktkTu4Sq53p/Nm3YcQKBgQDzlHwo8kQCLL98lFOK\nZfvPX6sI5CZJRX1i3GaN3l/zT1OZrRslpPHYCmGoWtc7Pxc1xgzw73nzHI362Wm7\nbUX1mDyhxwU2Nl0Y0Gm/1UgxaR0llEcPfcYi82gw+E51kLZU5R0WlM9N5Gi12aTB\nSdNY7pMs9mm3qDBKm7vSylg29wKBgQDgx4n67XwaoWahllfUBQjIqUhNN0VkFv4W\nsvRRZb3qfy7U7NyWo71sTihYXhrSnk26h+f/5oun1Y7j3eCiXmAPpJkNIOuZX5V6\n9H2baCXtANrtlhtv6mzY/8yfLhHU0rMFVSLkOHIyoMXr8rA+xarCHAfi/psD2EKF\nC5rS0BpeSQKBgGqOpJpNEY9aABMB2GINJ1Ga6nmjRVR8f9PF019wzszkARCTd/LJ\n67q1H+/Efa+/c+nkUDj+qny+GyaIAgcqUJaWGMA1DoSe169JTVnMdh6Xe1a7PTL7\ntLgJf6Ucm0Y3HmyZJlaAlwfeSihzo+2i3EBlbiEXUzwy6Z1Z75rRRjIVAoGAIYbB\nltK7MwGl3C4fdXk2wS82oIXA7NfdGCei900UkZhctNeLY1CS3UefDuciWw3PjCXf\nPbT2WZcp0+TxL2aiL1MenO2vFlZCZm93GKnlFj+NZ+h+uSefCpLEw21MrZCrsPzs\n0lt09QYz3yh4jzRObttddccB+gXUjiGX+x+c/zkCgYA12bXlIfhss0SLdLUpgB4L\n6lDTPeSxlAYAOpvIUoM0+Lx2JTYf92Q0PzURNnEEIDzVcQo6F8ojDmPdOaYB2b5+\nsUJqY9JyCMxGX2XRBpBCZCIwoEAtxXLj+0WkSH2nFXBgErS0BKAIRe8/MDrz4Wqi\n2YF5vZSJHD8ICtx1d/dosg==\n-----END PRIVATE KEY-----\n";
const PUB = "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1d/IWY85ipyGrWQDyT3G\nF3h4TEwvqRL/dTqUgTetdiAaXeZk5JOtOB55nDlNIFsS7EI1huiJAABkrJKi5Ae2\nRoG68bvoyvZ0LWJsHP6Pw69pcJt6s/qAcirSNQUPrub8yRdMwMb0TOqg7wR8NLjO\n5ONqDT+0XA7nqZd1dFqEHGGMszns4NmAHdWTdsEFd2NW+U4Jd4Wqf5wFStHtvKgw\nf3JTze6L1DXlD109Oc8NVhzBJNsXacKqzOeMvXH6xTdXweh6OrkAvsJ0xtxxQxTG\n4wqAiq2w3h0ikrk+GzlzKxIT0TGiFT6aAr5H8bxNd2HE/XsKnSmVyECKOtukXGxe\nbwIDAQAB\n-----END PUBLIC KEY-----\n";

describe("Alipay (CN)", () => {
  const orig = { appId: process.env.ALIPAY_APP_ID, priv: process.env.ALIPAY_PRIVATE_KEY, pub: process.env.ALIPAY_PUBLIC_KEY };
  beforeAll(() => {
    process.env.ALIPAY_APP_ID = "2021000000000000";
    process.env.ALIPAY_PRIVATE_KEY = PRIV;
    process.env.ALIPAY_PUBLIC_KEY = PUB;
  });
  afterAll(() => {
    process.env.ALIPAY_APP_ID = orig.appId;
    process.env.ALIPAY_PRIVATE_KEY = orig.priv;
    process.env.ALIPAY_PUBLIC_KEY = orig.pub;
  });

  it("signs and verifies an RSA2 payload", () => {
    const params = { app_id: "2021000000000000", method: "alipay.trade.page.pay", charset: "utf-8", timestamp: "2026-08-16 10:00:00" };
    const sign = alipaySign(params, PRIV);
    expect(sign.length).toBeGreaterThan(100);
    expect(alipayVerify(params, sign, PUB)).toBe(true);
    expect(alipayVerify({ ...params, timestamp: "tampered" }, sign, PUB)).toBe(false);
  });

  it("excludes sign/sign_type from the sign string", () => {
    const s1 = buildSignString({ a: "1", b: "2", sign: "x", sign_type: "RSA2" });
    const s2 = buildSignString({ a: "1", b: "2" });
    expect(s1).toBe(s2);
  });

  it("builds a page-pay URL with the gateway", () => {
    const { url, params } = buildAlipayPayUrl({ subject: "Pro", outTradeNo: "f:pro:1", totalAmount: "45.00" });
    expect(params.method).toBe("alipay.trade.page.pay");
    expect(params.sign_type).toBe("RSA2");
    expect(url).toContain("openapi-sandbox.dl.alipaydev.com");
    expect(url).toContain("sign=");
  });

  it("verifies a callback (notify) payload", () => {
    const params = { out_trade_no: "f:pro:9", trade_status: "TRADE_SUCCESS", total_amount: "45.00" };
    const sign = alipaySign(params, PRIV);
    expect(verifyAlipayCallback({ ...params, sign }, PUB)).toBe(true);
    expect(verifyAlipayCallback({ ...params, sign, total_amount: "1.00" }, PUB)).toBe(false);
  });

  it("reports config readiness", () => {
    process.env.ALIPAY_PRIVATE_KEY = "";
    expect(isAlipayConfigured(getAlipayConfig())).toBe(false);
    process.env.ALIPAY_PRIVATE_KEY = PRIV;
    expect(isAlipayConfigured(getAlipayConfig())).toBe(true);
  });
});

describe("WeChat Pay v3 (CN)", () => {
  const API_V3_KEY = "0123456789abcdef0123456789abcdef"; // 32 bytes

  it("builds a valid Authorization header", () => {
    const h = wechatAuthHeader({
      method: "POST",
      urlPath: "/v3/pay/transactions/native",
      body: "{}",
      mchId: "1900000109",
      serial: "ABC123",
      privateKey: PRIV,
    });
    expect(h.startsWith("WECHATPAY2-SHA256-RSA2048")).toBe(true);
    expect(h).toContain('mchid="1900000109"');
    expect(h).toContain('serial_no="ABC123"');
    expect(h).toContain("signature=");
  });

  it("verifies the platform callback signature", () => {
    const body = JSON.stringify({ id: "txn-1" });
    const ts = String(Math.floor(Date.now() / 1000));
    const nonce = "abc123";
    const message = ts + "\n" + nonce + "\n" + body + "\n";
    const { createSign } = require("crypto");
    const signer = createSign("RSA-SHA256");
    signer.update(message, "utf8");
    const signature = signer.sign(PRIV, "base64");
    expect(wechatVerifyCallback({ timestamp: ts, nonce, body, signature, platformPublicKey: PUB })).toBe(true);
    expect(wechatVerifyCallback({ timestamp: ts, nonce, body: body + "x", signature, platformPublicKey: PUB })).toBe(false);
  });

  it("decrypts the AES-256-GCM resource (round-trip)", () => {
    const plaintext = JSON.stringify({ out_trade_no: "f:pro:1", trade_state: "SUCCESS" });
    const nonce = "a1b2c3d4e5f6";
    const aad = "transaction";
    const cipher = createCipheriv("aes-256-gcm", Buffer.from(API_V3_KEY, "utf8"), Buffer.from(nonce, "utf8"));
    cipher.setAAD(Buffer.from(aad, "utf8"));
    const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    const ciphertext = Buffer.concat([enc, tag]).toString("base64");
    const dec = wechatDecryptResource({ ciphertext, nonce, associatedData: aad, apiV3Key: API_V3_KEY });
    expect(dec).toBe(plaintext);
    expect(wechatDecryptResource({ ciphertext, nonce, associatedData: "wrong", apiV3Key: API_V3_KEY })).toBeNull();
  });

  it("reports config readiness", () => {
    process.env.WECHAT_MCH_ID = "1900000109";
    process.env.WECHAT_APP_ID = "wx123";
    process.env.WECHAT_API_V3_KEY = API_V3_KEY;
    process.env.WECHAT_MERCHANT_PRIVATE_KEY = PRIV;
    expect(isWechatConfigured(getWechatConfig())).toBe(true);
    process.env.WECHAT_MCH_ID = "";
    expect(isWechatConfigured(getWechatConfig())).toBe(false);
  });
});
