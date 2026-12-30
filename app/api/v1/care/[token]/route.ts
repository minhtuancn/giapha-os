import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { answerJob, CARE_PAGE, mayStep } from "@/lib/care/server";
import { isWorkerStep, MOST_PHOTOS } from "@/lib/care/values";
import { MAX_PHOTO_BYTES, preparePhoto } from "@/lib/photos/prepare";
import { dropPhoto } from "@/lib/sites/server";
import { getStorage } from "@/lib/storage";
import { checkRateLimit } from "@/utils/api/rateLimit";

export const runtime = "nodejs";

const RATE_LIMIT = { maxTokens: 20, refillRate: 0.2, windowMs: 60_000 };

/** The worker answers, or reports with photos. Whoever holds the link may; it was given to nobody else. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const refuse = (error: string, status: number) => Response.json({ ok: false, error }, { status });
  const { token } = await params;
  if (!checkRateLimit(`care:${token.slice(0, 40)}`, RATE_LIMIT).allowed) return refuse("tooMany", 429);
  const form = await request.formData().catch(() => null);
  const step = form?.get("step");
  if (!form || !isWorkerStep(step)) return refuse("failed", 400);
  const jobId = await mayStep(token, step);
  if (!jobId) return refuse("gone", 404);

  const note = String(form.get("note") ?? "").trim().slice(0, 1000);
  const files = step === "report" ? form.getAll("photo").filter((entry): entry is File => entry instanceof File && entry.size > 0) : [];
  if (step === "report" && !files.length) return refuse("noPicture", 400);
  if (files.length > MOST_PHOTOS || files.some(({ size }) => size > MAX_PHOTO_BYTES)) return refuse("tooLarge", 413);

  const stored: string[] = [];
  const undo = () => Promise.all(stored.map(dropPhoto));
  for (const file of files) {
    const picture = await preparePhoto(Buffer.from(await file.arrayBuffer()), false);
    const url = typeof picture === "string" ? null : (await getStorage().upload("grave-photos", `care/${jobId}/${crypto.randomUUID()}.jpg`, picture.data)).url;
    if (!url) {
      await undo();
      return refuse(typeof picture === "string" ? "noPicture" : "failed", typeof picture === "string" ? 400 : 500);
    }
    stored.push(url);
  }
  if (!(await answerJob(token, step, note, stored))) {
    await undo();
    return refuse("gone", 409);
  }
  revalidatePath(CARE_PAGE);
  return Response.json({ ok: true });
}
