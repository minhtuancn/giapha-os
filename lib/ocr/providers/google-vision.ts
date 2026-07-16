import type { OcrImageInput, OcrProvider, OcrResult } from "@/lib/ocr/types";

export class GoogleVisionOcrProvider implements OcrProvider {
  readonly name = "google-vision" as const;

  constructor(private readonly apiKey: string) {}

  async recognize(input: OcrImageInput): Promise<OcrResult> {
    try {
      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                image: { content: input.buffer.toString("base64") },
                features: [{ type: "TEXT_DETECTION" }],
              },
            ],
          }),
        },
      );

      if (!response.ok) {
        throw new Error();
      }

      const payload = await response.json();
      const result = payload.responses?.[0];
      if (result?.error) {
        throw new Error();
      }

      const confidences = (result?.textAnnotations ?? [])
        .map((annotation: { confidence?: unknown }) => annotation.confidence)
        .filter((confidence: unknown): confidence is number => typeof confidence === "number");

      return {
        rawText: result?.fullTextAnnotation?.text ?? "",
        ...(confidences.length > 0
          ? { confidence: confidences.reduce((sum: number, confidence: number) => sum + confidence, 0) / confidences.length }
          : {}),
      };
    } catch {
      throw new Error("Google Vision OCR request failed");
    }
  }
}
