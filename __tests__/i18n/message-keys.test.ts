/**
 * Every literal `t("key")` must exist in all three locales. A missing key
 * renders as "namespace.key" on screen, which no type check catches.
 */
import fs from "fs";
import path from "path";
import ts from "typescript";

const ROOT = path.resolve(__dirname, "../..");
const LOCALES = ["vi", "en", "zh"];
const messages = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join(ROOT, `messages/${locale}.json`), "utf8")),
  ]),
);

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function lookup(tree: unknown, key: string): unknown {
  return key.split(".").reduce<any>((node, part) => node?.[part], tree);
}

/** The namespace passed to useTranslations/getTranslations, or null for other calls. */
function namespaceOf(node: ts.Expression | undefined): string | null {
  let expression = node;
  while (expression && ts.isAwaitExpression(expression)) expression = expression.expression;
  if (!expression || !ts.isCallExpression(expression)) return null;
  if (!/^(use|get)Translations$/.test(expression.expression.getText())) return null;
  const argument = expression.arguments[0];
  if (!argument) return "";
  return ts.isStringLiteralLike(argument) ? argument.text : null;
}

function missingKeys(file: string): string[] {
  const text = fs.readFileSync(file, "utf8");
  if (!text.includes("Translations")) return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const missing: string[] = [];

  // Each function scope inherits the translators declared around it.
  const visit = (node: ts.Node, outer: Map<string, string>) => {
    let scope = outer;
    if (ts.isBlock(node) || ts.isSourceFile(node)) {
      scope = new Map(outer);
      for (const statement of node.statements) {
        if (!ts.isVariableStatement(statement)) continue;
        for (const { name, initializer } of statement.declarationList.declarations) {
          const namespace = namespaceOf(initializer);
          if (ts.isIdentifier(name) && namespace !== null) scope.set(name.text, namespace);
        }
      }
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const namespace = scope.get(node.expression.text);
      const argument = node.arguments[0];
      if (namespace !== undefined && argument && ts.isStringLiteralLike(argument)) {
        const key = [namespace, argument.text].filter(Boolean).join(".");
        for (const locale of LOCALES) {
          if (typeof lookup(messages[locale], key) !== "string") {
            missing.push(`${path.relative(ROOT, file)}: ${key} (${locale})`);
          }
        }
      }
    }
    node.forEachChild((child) => visit(child, scope));
  };
  visit(source, new Map());
  return missing;
}

it("has every message the code asks for", () => {
  const files = ["app", "components"].flatMap((dir) => sourceFiles(path.join(ROOT, dir)));
  expect(files.flatMap(missingKeys)).toEqual([]);
});
