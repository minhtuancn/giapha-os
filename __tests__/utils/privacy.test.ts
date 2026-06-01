import { maskFieldValue, DEFAULT_FIELD_PRIVACY } from "@/utils/privacy";

describe("maskFieldValue", () => {
  it("returns value when user level matches field privacy", () => {
    expect(maskFieldValue("full_name", "Nguyễn Văn A", "public", "public")).toBe("Nguyễn Văn A");
  });

  it("returns masked when user level is lower than field privacy", () => {
    expect(maskFieldValue("phone", "0901234567", "public", "admin")).toBe("[Ẩn]");
  });

  it("returns null when value is null", () => {
    expect(maskFieldValue("full_name", null, "public", "public")).toBeNull();
  });
});

describe("DEFAULT_FIELD_PRIVACY", () => {
  it("has full_name as public", () => {
    expect(DEFAULT_FIELD_PRIVACY.full_name).toBe("public");
  });

  it("has phone as admin", () => {
    expect(DEFAULT_FIELD_PRIVACY.phone).toBe("admin");
  });
});
