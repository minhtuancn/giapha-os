/** @jest-environment node */
import { readdirSync, readFileSync } from "node:fs";

const image = readFileSync("Dockerfile", "utf8");
const verify = readFileSync("scripts/verify.sh", "utf8");
const version = (file: string) => file.slice(1).split(/[._]/).slice(0, 2).map(Number);

// The schema sync at start refuses a new unique column on a table that has rows, and moves no data:
// the SQL files have to run before it.
it.each(readdirSync("docs/migrations").filter((file) => /^v\d/.test(file) && version(file)[0] === 2 && version(file)[1] >= 26))("%s is in the image and in the release check", (file) => {
  expect(image).toContain(`/app/docs/migrations/${file} `);
  expect(verify).toContain(`docs/migrations/${file}`);
});
