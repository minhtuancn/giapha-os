import { createWorker } from "tesseract.js";
import type { OcrImageInput, OcrProvider, OcrResult } from "@/lib/ocr/types";

export class TesseractOcrProvider implements OcrProvider {
  readonly name = "tesseract" as const;

  async recognize(input: OcrImageInput): Promise<OcrResult> {
    const worker = await createWorker("vie");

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
