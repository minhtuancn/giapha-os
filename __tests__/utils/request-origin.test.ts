/** @jest-environment node */
import { requestOrigin } from "@/utils/siteUrl";

const request = (headers: Record<string, string>) => new Request("http://0.0.0.0:3000/api/v1/auth/confirm-invitation", { headers });

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
});

it("takes the scheme of the configured address when the host is the same", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://giapha.go7s.net";
  expect(requestOrigin(request({ host: "giapha.go7s.net", "x-forwarded-proto": "http" }))).toBe("https://giapha.go7s.net");
  expect(requestOrigin(request({ host: "localhost:8765" }))).toBe("http://localhost:8765");
});

it("answers with the address the visitor used, not the inner one", () => {
  expect(requestOrigin(request({ host: "giapha.go7s.net", "x-forwarded-proto": "https" }))).toBe("https://giapha.go7s.net");
  expect(requestOrigin(request({ "x-forwarded-host": "giapha.go7s.net, inner", host: "0.0.0.0:3000", "x-forwarded-proto": "https,http" }))).toBe("https://giapha.go7s.net");
  expect(requestOrigin(request({ host: "localhost:8765" }))).toBe("http://localhost:8765");
});
