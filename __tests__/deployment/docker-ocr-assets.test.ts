import { readFile } from "node:fs/promises";
import path from "node:path";

test("the image of the app brings the program that reads Vietnamese stones", async () => {
  const dockerfile = await readFile(path.join(process.cwd(), "Dockerfile"), "utf8");
  const runner = dockerfile.slice(dockerfile.indexOf("AS runner"));

  // The Debian package of the letters brings the program along.
  expect(runner).toMatch(/apt-get install .*tesseract-ocr-vie/);
});
