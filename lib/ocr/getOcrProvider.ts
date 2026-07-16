import "server-only";

import { getDb } from "@/lib/db";
import { GoogleVisionOcrProvider } from "@/lib/ocr/providers/google-vision";
import { TesseractOcrProvider } from "@/lib/ocr/providers/tesseract";
import type { OcrProvider } from "@/lib/ocr/types";
import { decrypt } from "@/utils/encryption";

type OcrConfig = {
  provider: string;
  api_key_encrypted: string | null;
  is_active: boolean;
};

export async function getFamilyOcrProvider(familyId: string): Promise<OcrProvider | null> {
  const db = getDb();
  const { data } = (await db
    .from("ocr_configs")
    .select("provider, api_key_encrypted, is_active")
    .eq("family_id", familyId)
    .maybeSingle()) as { data: OcrConfig | null };

  if (!data || !data.is_active) {
    return null;
  }

  if (data.provider === "tesseract") {
    return new TesseractOcrProvider();
  }

  if (data.provider === "google-vision") {
    if (!data.api_key_encrypted) {
      return null;
    }

    return new GoogleVisionOcrProvider(decrypt(data.api_key_encrypted));
  }

  throw new Error("Unsupported OCR provider");
}
