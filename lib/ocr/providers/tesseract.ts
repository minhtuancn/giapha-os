import { spawn } from "node:child_process";
import type { OcrImageInput, OcrProvider, OcrResult } from "@/lib/ocr/types";

const TIMEOUT_MS = 30_000;

/** The program for Vietnamese on this machine; the image of the app brings it along. */
function run(args: string[], input?: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    // One core for each reading: the site has to go on answering.
    const program = spawn("tesseract", args, { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, stdio: ["pipe", "pipe", "ignore"], timeout: TIMEOUT_MS, killSignal: "SIGKILL" });
    const parts: Buffer[] = [];
    program.stdout.on("data", (part: Buffer) => parts.push(part));
    program.on("error", reject);
    program.on("close", (code) => (code === 0 ? resolve(Buffer.concat(parts).toString("utf8")) : reject(new Error(`tesseract ended with ${code}`))));
    // It may end before it has read everything; how it ended says enough.
    program.stdin.on("error", () => undefined);
    program.stdin.end(input);
  });
}

let installed: Promise<boolean> | undefined;
export const canReadHere = () => (installed ??= run(["--list-langs"]).then((languages) => /^vie$/m.test(languages), () => false));

export class TesseractOcrProvider implements OcrProvider {
  readonly name = "tesseract" as const;

  async recognize(input: OcrImageInput): Promise<OcrResult> {
    // 11: words anywhere, as on a stone, instead of a page of text.
    return { rawText: (await run(["stdin", "stdout", "-l", "vie", "--psm", "11"], input.buffer)).trim() };
  }
}
