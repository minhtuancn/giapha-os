import fs from "node:fs";
import path from "node:path";

it("a place opens in Google Maps; OpenStreetMap is only credited", () => {
  const wrong = ["app", "components", "lib"].flatMap((folder) =>
    fs
      .readdirSync(path.join(process.cwd(), folder), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .filter((file) => /openstreetmap\.org\/(\?mlat|#map)/.test(fs.readFileSync(path.join(process.cwd(), folder, file), "utf8"))),
  );
  expect(wrong).toEqual([]);
});
