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

import { maskName, maskPhone, shouldMask } from "@/utils/privacy";

describe("maskName", () => {
  it("masks a standard full name", () => {
    expect(maskName("Đoàn Minh Tuấn")).toBe("Đoàn Minh T**n");
  });
  
  it("masks a single word name", () => {
    expect(maskName("Nam")).toBe("N*m");
    expect(maskName("An")).toBe("A*");
  });
  
  it("handles empty strings", () => {
    expect(maskName("")).toBe("");
  });
});

describe("maskPhone", () => {
  it("masks last 4 digits of a normal phone", () => {
    expect(maskPhone("0912345678")).toBe("091234****");
  });

  it("returns original if too short", () => {
    expect(maskPhone("12345")).toBe("12345");
  });

  it("handles empty strings", () => {
    expect(maskPhone("")).toBe("");
  });
});

describe("shouldMask", () => {
  it("returns false for deceased", () => {
    expect(shouldMask(true, "private")).toBe(false);
  });

  it("returns false for living but public privacy level", () => {
    expect(shouldMask(false, "public")).toBe(false);
  });

  it("returns true for living without public privacy level", () => {
    expect(shouldMask(false, "members")).toBe(true);
    expect(shouldMask(false, null)).toBe(true);
  });
});
