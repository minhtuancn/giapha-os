import "server-only";
import sharp from "sharp";
import { isWholeView, readPhotoFacts } from "./facts";

export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
/** What most phones can still show as one picture. */
const WIDEST = 8192;
const MAX_PIXELS = 150_000_000;

export interface Prepared {
  data: Buffer;
  width: number;
  height: number;
}

/**
 * Whatever the file says it is, it has to be a picture. Drawing it anew stands it
 * upright and leaves out where it was taken: the bucket is public. A 360 photo of
 * a part of the view is set into the whole one.
 */
export async function preparePhoto(file: Buffer, panorama: boolean): Promise<Prepared | "unreadable" | "notWhole"> {
  try {
    const open = () => sharp(file, { limitInputPixels: MAX_PIXELS });
    const { autoOrient } = await open().metadata();
    const { width, height } = autoOrient;
    let picture = open().autoOrient();
    if (!panorama) picture = picture.resize(2000, 2000, { fit: "inside", withoutEnlargement: true });
    else if (isWholeView(width, height)) picture = picture.resize({ width: WIDEST, withoutEnlargement: true });
    else {
      const part = readPhotoFacts(new Uint8Array(file).buffer).panorama;
      if (!part || !isWholeView(part.fullWidth, part.fullHeight) || part.left + width > part.fullWidth || part.top + height > part.fullHeight) return "notWhole";
      const scale = Math.min(1, WIDEST / part.fullWidth);
      const full = Math.round((part.fullWidth * scale) / 2) * 2;
      const [wide, high] = [Math.floor(width * scale), Math.floor(height * scale)];
      const left = Math.min(Math.floor(part.left * scale), full - wide);
      const top = Math.min(Math.floor(part.top * scale), full / 2 - high);
      picture = picture.resize(wide, high, { fit: "fill" }).extend({ left, top, right: full - wide - left, bottom: full / 2 - high - top, background: "#44403c" });
    }
    const { data, info } = await picture.flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return "unreadable";
  }
}
