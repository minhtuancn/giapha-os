import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(
  path.join(process.cwd(), "app/dashboard/gallery/page.tsx"),
  "utf8",
);
const clientSource = fs.readFileSync(
  path.join(process.cwd(), "components/gallery/GalleryPageClient.tsx"),
  "utf8",
);

it("no page looks for a token under a name nobody writes", () => {
  const files = fs.readdirSync(path.join(process.cwd(), "components"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".tsx"));
  const wrong = files.filter((file) => /getItem\(['"]access_token['"]\)/.test(fs.readFileSync(path.join(process.cwd(), "components", file), "utf8")));
  expect(wrong).toEqual([]);
});

describe("GalleryPage family context", () => {
  it("uses the active family instead of an arbitrary family record", () => {
    expect(source).toContain('getActiveFamilyId()');
    expect(source).not.toContain(".from('families').select('id').limit(1)");
  });

  it("refreshes the visible grid after upload succeeds", () => {
    expect(clientSource).toContain("setGalleryVersion((version) => version + 1)");
    expect(clientSource).toContain("refreshKey={galleryVersion}");
  });
});
