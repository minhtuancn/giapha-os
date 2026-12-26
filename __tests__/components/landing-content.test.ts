import fs from "node:fs";
import path from "node:path";

const landingSource = fs.readFileSync(
  path.join(process.cwd(), "components/LandingPage.tsx"),
  "utf8",
);

describe("LandingPage production content", () => {
  it("does not advertise hard-coded demo family routes", () => {
    expect(landingSource).not.toContain('slug="demo-');
    expect(landingSource).not.toContain("SampleFamilyCard");
  });
});
