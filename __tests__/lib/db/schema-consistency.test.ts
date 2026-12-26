/**
 * Statically checks every `db.from("table")...` chain in the app against the
 * Prisma schema. A wrong table or column fails only at runtime and used to
 * surface as an empty screen, so catch it here instead.
 */
import fs from "fs";
import path from "path";
import ts from "typescript";
import { findField, getModelMeta } from "@/lib/db/model-metadata";
import { TABLE_TO_MODEL } from "@/lib/db/prisma-adapter";

const ROOT = path.resolve(__dirname, "../../..");
const SOURCE_DIRS = ["app", "components", "lib", "utils"];

const COLUMN_METHODS = new Set([
  "eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in", "not", "contains", "order",
]);
const WRITE_METHODS = new Set(["insert", "update", "upsert"]);

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Top-level plain columns of a select string; embeds are checked by the adapter tests. */
function selectedColumns(select: string): string[] {
  let depth = 0;
  let token = "";
  const parts: string[] = [];
  for (const char of select) {
    if (char === "(") depth++;
    if (char === "," && depth === 0) {
      parts.push(token);
      token = "";
      continue;
    }
    token += char;
    if (char === ")") depth--;
  }
  parts.push(token);
  return parts
    .map((part) => part.trim())
    .filter((part) => part && part !== "*" && !part.includes("("))
    .map((part) => part.split(":").pop()!.trim());
}

function objectKeys(node: ts.Expression): string[] {
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap((el) => objectKeys(el));
  if (!ts.isObjectLiteralExpression(node)) return [];
  return node.properties.flatMap((property) => {
    if (ts.isSpreadAssignment(property)) {
      const spread = property.expression;
      const inner = ts.isParenthesizedExpression(spread) ? spread.expression : spread;
      if (ts.isConditionalExpression(inner)) {
        return [...objectKeys(inner.whenTrue), ...objectKeys(inner.whenFalse)];
      }
      if (ts.isBinaryExpression(inner)) return objectKeys(inner.right);
      return objectKeys(inner);
    }
    return property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
      ? [property.name.text]
      : [];
  });
}

function problemsIn(file: string): string[] {
  const source = ts.createSourceFile(
    file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const problems: string[] = [];

  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "from" &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      !/^(Array|Buffer|storage)$/.test(node.expression.expression.getText(source))
    ) {
      const table = node.arguments[0].text;
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      const where = `${path.relative(ROOT, file)}:${line + 1}`;
      const model = TABLE_TO_MODEL[table];
      const meta = model ? getModelMeta(model) : undefined;
      if (!meta) {
        problems.push(`${where} unknown table "${table}"`);
      } else {
        const check = (columns: string[]) => {
          for (const column of columns) {
            if (!findField(meta, column)) problems.push(`${where} "${table}" has no column "${column}"`);
          }
        };
        // Walk outwards along the method chain that starts at this .from()
        let current: ts.Node = node;
        while (
          ts.isPropertyAccessExpression(current.parent) &&
          ts.isCallExpression(current.parent.parent) &&
          current.parent.parent.expression === current.parent
        ) {
          const method = current.parent.name.text;
          const [first] = current.parent.parent.arguments;
          if (first && ts.isStringLiteralLike(first)) {
            if (method === "select") check(selectedColumns(first.text));
            else if (COLUMN_METHODS.has(method) && !first.text.includes(".")) check([first.text]);
          }
          if (first && WRITE_METHODS.has(method)) check(objectKeys(first));
          current = current.parent.parent;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

test("every database query uses tables and columns that exist", () => {
  const problems = SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir))).flatMap(problemsIn);
  expect(problems).toEqual([]);
});
