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

describe("GalleryPage family context", () => {
  it("uses selected family cookie instead of an arbitrary family record", () => {
    expect(source).toContain('cookieStore.get("current_family_id")');
    expect(source).not.toContain(".from('families').select('id').limit(1)");
  });

  it("refreshes the visible grid after upload succeeds", () => {
    expect(clientSource).toContain("setGalleryVersion((version) => version + 1)");
    expect(clientSource).toContain("refreshKey={galleryVersion}");
  });
});
