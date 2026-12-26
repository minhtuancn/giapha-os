/** Every `/api/...` path the browser code requests must have a route handler. */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");

function files(dir: string, match: RegExp): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : files(full, match);
    return match.test(entry.name) ? [full] : [];
  });
}

const routes = files(path.join(ROOT, "app/api"), /^route\.ts$/).map((file) =>
  path.relative(path.join(ROOT, "app"), path.dirname(file)).split(path.sep),
);

function exists(url: string): boolean {
  const parts = url.split("/").filter(Boolean);
  return routes.some(
    (route) =>
      route.length === parts.length &&
      route.every((segment, i) => segment.startsWith("[") || parts[i] === "*" || segment === parts[i]),
  );
}

it("only calls API routes that exist", () => {
  const missing = ["app", "components", "hooks", "utils"]
    .flatMap((dir) => files(path.join(ROOT, dir), /\.tsx?$/))
    .filter((file) => !file.includes(`${path.sep}app${path.sep}api${path.sep}`))
    .flatMap((file) => {
      const code = fs.readFileSync(file, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
      return [...code.matchAll(/["'`](\/api\/(?:v1\/)?[^"'`\s?]*)/g)]
        .map((match) => match[1].replace(/\$\{[^}]*\}/g, "*").replace(/\$\{.*$/, "*"))
        .filter((url) => !url.endsWith("/") && !exists(url))
        .map((url) => `${path.relative(ROOT, file)}: ${url}`);
    });
  expect(missing).toEqual([]);
});
