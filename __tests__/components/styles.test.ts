import { execSync } from "child_process";

/** Viewers without anything to type in. */
const VIEWERS = ["app/docs/SwaggerUI.tsx", "components/graves/PanoramaViewerInner.tsx"];

it("loads every stylesheet with the layout, never with a part that comes later", () => {
  // React holds back updates until a late stylesheet is there: text typed meanwhile disappears.
  const found = execSync(`grep -rlE "import ['\\"].*\\.css['\\"]" app components hooks lib`, { encoding: "utf8" });
  expect(found.trim().split("\n").sort()).toEqual([...VIEWERS, "app/layout.tsx"].sort());
});
