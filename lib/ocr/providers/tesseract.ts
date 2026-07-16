import { createWorker } from "tesseract.js";
import type { OcrImageInput, OcrProvider, OcrResult } from "@/lib/ocr/types";

function getLocalTesseractPaths() {
  const corePath = process.env.TESSERACT_CORE_PATH;
  const langPath = process.env.TESSERACT_LANG_PATH;
  const workerPath = process.env.TESSERACT_WORKER_PATH;
  if (!corePath || !langPath || !workerPath) {
    throw new Error("Local Tesseract paths are not configured");
  }
  return { corePath, langPath, workerPath };
}

export class TesseractOcrProvider implements OcrProvider {
  readonly name = "tesseract" as const;

  async recognize(input: OcrImageInput): Promise<OcrResult> {
    const worker = await createWorker("vie", 1, getLocalTesseractPaths());

    try {
      const { data } = await worker.recognize(input.buffer);

      return {
        rawText: data.text,
        ...(typeof data.confidence === "number"
          ? { confidence: data.confidence / 100 }
          : {}),
      };
    } finally {
      await worker.terminate();
    }
  }
}
