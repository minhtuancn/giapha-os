import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { MAX_PHOTO_BYTES, preparePhoto } from "@/lib/photos/prepare";
import { contribute, decidersOf, dropPhoto, getSite } from "@/lib/sites/server";
import { getStorage } from "@/lib/storage";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkRateLimit } from "@/utils/api/rateLimit";

export const runtime = "nodejs";

const RATE_LIMIT = { maxTokens: 40, refillRate: 0.5, windowMs: 60_000 };
const STATUS: Record<string, number> = { tooMany: 429, forbidden: 403, gone: 404 };

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/** A photo for a shared cemetery. Like every contribution it waits for approval, unless the sender decides there. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ siteId: string }> }) {
  const answer = (data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
  const refuse = (error: string, status: number) => answer({ ok: false, error }, status);
  const auth = await verifyAuth(request);
  const who = auth.valid ? await decidersOf(auth.userId) : null;
  if (!who) return refuse("forbidden", 401);
  if (!checkRateLimit(`site-photo:${who.userId}`, RATE_LIMIT).allowed) return refuse("tooMany", 429);

  const { siteId } = await params;
  const site = await getSite(siteId).catch(() => null);
  if (!site) return refuse("gone", 404);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) return refuse("noPicture", 400);
  if (file.size > MAX_PHOTO_BYTES) return refuse("tooLarge", 413);
  const panorama = form.get("panorama") === "true";
  const picture = await preparePhoto(Buffer.from(await file.arrayBuffer()), panorama);
  if (picture === "unreadable") return refuse("noPicture", 400);
  if (picture === "notWhole") return refuse("notWhole", 400);

  const { url } = await getStorage().upload("grave-photos", `sites/${siteId}/${crypto.randomUUID()}.jpg`, picture.data);
  if (!url) return refuse("failed", 500);
  const number = (name: string) => (form.get(name) ? Number(form.get(name)) : null);
  const values = { url, panorama, caption: form.get("caption"), lat: number("lat"), lng: number("lng"), takenOn: form.get("takenOn"), graveId: form.get("graveId") };
  const result = await contribute(who, { kind: "photo", siteId, values }).catch(() => ({ ok: false, error: "failed" }) as const);
  if (!result.ok) {
    await dropPhoto(url);
    return refuse(result.error, STATUS[result.error] ?? 500);
  }
  revalidatePath("/nghia-trang", "layout");
  revalidatePath("/dashboard/cemetery-review");
  return answer({ ok: true, applied: result.applied }, 201);
}
