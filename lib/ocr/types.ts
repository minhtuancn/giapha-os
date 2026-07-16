export interface OcrImageInput {
  buffer: Buffer;
  mimeType: string;
}

export interface OcrResult {
  rawText: string;
  confidence?: number;
}

export interface GraveOcrDraft {
  fullName?: string;
  birthDate?: string;
  deathDate?: string;
  cemetery?: string;
  section?: string;
  plot?: string;
}

export interface OcrProvider {
  readonly name: "google-vision" | "tesseract";
  recognize(input: OcrImageInput): Promise<OcrResult>;
}
