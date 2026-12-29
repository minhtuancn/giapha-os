import type { NextRequest } from "next/server";
import { MAX_PHOTO_BYTES } from "@/lib/photos/prepare";
import { readStone, ReaderBusy } from "@/lib/ocr/readStone";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

export const runtime = "nodejs";

const RATE_LIMIT = { maxTokens: 10, refillRate: 10 / 60, windowMs: 60_000 };

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/** Reads the words on a stone in a picture that is not kept. Anyone with an account may ask. */
export async function POST(request: NextRequest) {
  const answer = (data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
  const auth = await verifyAuth(request);
  if (!auth.valid || !auth.userId) return answer({ error: "Unauthorized", code: "UNAUTHORIZED" }, 401);
  if (!checkRateLimit(`stone:${auth.userId}:${getClientIp(request)}`, RATE_LIMIT).allowed) return answer({ error: "Too many requests", code: "RATE_LIMITED" }, 429);

  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return answer({ error: "No picture", code: "MISSING_FILE" }, 400);
  if (file.size > MAX_PHOTO_BYTES) return answer({ error: "File too large", code: "FILE_TOO_LARGE" }, 413);
  try {
    // What the family pays for is used by those who also edit its tree.
    const reading = await readStone(Buffer.from(await file.arrayBuffer()), auth.userId, isFamilyEditor(auth) ? (auth.familyId ?? null) : null);
    if (reading === "unreadable") return answer({ error: "Not a readable picture", code: "INVALID_TYPE" }, 400);
    return reading ? answer(reading) : answer({ error: "Nothing here can read pictures", code: "NOT_CONFIGURED" }, 503);
  } catch (error) {
    if (error instanceof ReaderBusy) return answer({ error: "Too many requests", code: "BUSY" }, 429);
    console.error("Stone not read:", error);
    return answer({ error: "Reading failed", code: "FAILED" }, 502);
  }
}
