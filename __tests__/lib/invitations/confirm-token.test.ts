/** @jest-environment node */
import { confirmationOf, readConfirmation } from "@/lib/invitations/confirm-token";

const now = Date.UTC(2027, 0, 1);

it("reads back who may use which invitation", () => {
  expect(readConfirmation(confirmationOf("tok", "user-1", "A@Example.com", now), now + 1000)).toEqual({ token: "tok", userId: "user-1", email: "a@example.com" });
});

it("refuses a changed, foreign or old link", () => {
  const link = confirmationOf("tok", "user-1", "a@example.com", now);
  const [body, signature] = link.split(".");
  const other = Buffer.from(JSON.stringify({ token: "tok", userId: "user-2", email: "a@example.com", until: now + 9e9 })).toString("base64url");
  expect(readConfirmation(`${other}.${signature}`, now)).toBeNull();
  expect(readConfirmation(`${body}.${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`, now)).toBeNull();
  expect(readConfirmation(body, now)).toBeNull();
  expect(readConfirmation(42, now)).toBeNull();
  expect(readConfirmation(link, now + 4 * 86_400_000)).toBeNull();
});
