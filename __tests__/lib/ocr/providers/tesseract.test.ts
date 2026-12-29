import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

// A stand-in for the program, which not every machine has.
const folder = mkdtempSync(join(tmpdir(), "ocr-"));
const path = process.env.PATH;
const program = (script: string) => {
  writeFileSync(join(folder, "tesseract"), `#!/bin/sh\n${script}\n`);
  chmodSync(join(folder, "tesseract"), 0o755);
};
const load = () => {
  jest.resetModules();
  return jest.requireActual("@/lib/ocr/providers/tesseract") as typeof import("@/lib/ocr/providers/tesseract");
};

beforeAll(() => {
  process.env.PATH = `${folder}:${path}`;
});
afterAll(() => {
  process.env.PATH = path;
  rmSync(folder, { recursive: true });
});

test("hands the picture to the program and returns its words", async () => {
  program('echo "$@"; cat');
  const { TesseractOcrProvider } = load();
  await expect(new TesseractOcrProvider().recognize({ buffer: Buffer.from("Nguyễn Văn An"), mimeType: "image/png" })).resolves.toEqual({ rawText: "stdin stdout -l vie --psm 11\nNguyễn Văn An" });
});

test("a program that fails is an error, not an empty stone", async () => {
  program("exit 3");
  const { TesseractOcrProvider } = load();
  await expect(new TesseractOcrProvider().recognize({ buffer: Buffer.alloc(300_000), mimeType: "image/png" })).rejects.toThrow("tesseract ended with 3");
});

test("reads here only with the Vietnamese letters installed", async () => {
  program("echo eng; echo vie");
  await expect(load().canReadHere()).resolves.toBe(true);
  program("echo eng");
  await expect(load().canReadHere()).resolves.toBe(false);
});
