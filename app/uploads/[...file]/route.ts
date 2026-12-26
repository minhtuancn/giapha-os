import { getStorage } from "@/lib/storage";
import { isSafeFile } from "@/lib/storage/stored-file";
import { NextResponse } from "next/server";

const TYPES: Record<string, string> = {
  avif: "image/avif", gif: "image/gif", jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", webp: "image/webp",
};

/**
 * Pictures kept on disk (STORAGE_PROVIDER=local). The production server only
 * serves files that were in public/ when it started, so new ones come from here.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string[] }> }) {
  const [bucket, ...rest] = (await params).file;
  const file = { bucket, path: rest.join("/") };
  if ((process.env.STORAGE_PROVIDER || "local") !== "local" || !isSafeFile(file)) return new NextResponse(null, { status: 404 });
  try {
    const { body } = await getStorage().download(file.bucket, file.path);
    return new NextResponse(body, {
      headers: {
        "Content-Type": TYPES[file.path.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
