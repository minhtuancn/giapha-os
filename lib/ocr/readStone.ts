import "server-only";
import sharp from "sharp";
import { familyModel } from "@/lib/assistant/own";
import { complete, recordUse } from "@/lib/assistant/providers";
import { getDb } from "@/lib/db";
import { extractGraveDetails } from "./extractGraveDetails";
import { getFamilyOcrProvider } from "./getOcrProvider";
import { canReadHere, TesseractOcrProvider } from "./providers/tesseract";
import type { GraveOcrDraft, OcrResult } from "./types";

export interface StoneReading {
  rawText: string;
  suggested: GraveOcrDraft;
}

const ASKED = `Đây là ảnh một bia mộ ở Việt Nam. Chép lại nguyên văn các chữ khắc trên bia, mỗi dòng trên bia một dòng, giữ đúng dấu tiếng Việt.
Chữ nào không đọc được thì bỏ qua, tuyệt đối không đoán. Không giải thích gì thêm. Nếu không thấy ảnh hoặc trên ảnh không có chữ, chỉ trả lời: KHONG`;

/** A model with eyes reads carved and gilded letters far better than a program for printed pages. */
async function askModel(familyId: string, userId: string, picture: Buffer): Promise<string | null> {
  const model = await familyModel(familyId);
  if (!model) return null;
  const provider = { source: "own" as const, ...model };
  try {
    const { turn, tokens } = await complete(
      provider,
      [{ role: "user", content: [{ type: "text", text: ASKED }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${picture.toString("base64")}` } }] }],
      [],
    );
    await recordUse(userId, familyId, provider, tokens);
    const text = turn.content?.trim() ?? "";
    return !text || /^KH[OÔ]NG\W*$/iu.test(text) ? null : text;
  } catch (error) {
    // Many models cannot see; then the program on this server reads.
    console.error("[ocr] The model of the family did not read the picture:", error);
    return null;
  }
}

/** Letters are often light on dark stone, which the program does not expect. */
async function forProgram(picture: Buffer): Promise<Buffer> {
  const grey = sharp(picture).greyscale().normalise();
  const { channels } = await grey.clone().toBuffer().then((data) => sharp(data).stats());
  return (channels[0].mean < 128 ? grey.negate({ alpha: false }) : grey).png().toBuffer();
}

export class ReaderBusy extends Error {}
/** Each reading takes a whole core and much memory, so they stand in line, and not in a long one. */
const LONGEST_LINE = 4;
let line: Promise<unknown> = Promise.resolve();
let waiting = 0;

async function readHere(picture: Buffer): Promise<OcrResult> {
  if (waiting >= LONGEST_LINE) throw new ReaderBusy();
  waiting++;
  const turn = line.then(async () => new TesseractOcrProvider().recognize({ buffer: await forProgram(picture), mimeType: "image/png" }));
  line = turn.catch(() => undefined);
  return turn.finally(() => waiting--);
}

/** Whether the family switched the reading of stones off. */
async function isSwitchedOff(familyId: string): Promise<boolean> {
  const { data } = await getDb(familyId).from("ocr_configs").select("is_active").eq("family_id", familyId).maybeSingle();
  return data?.is_active === false;
}

/**
 * Reads a stone by the first means there is: what the family set up, its own
 * model, the program on this server. `family` is left out for people who may not
 * use what the family pays for. Null when nothing can read here.
 */
export async function readStone(file: Buffer, userId: string, family: string | null): Promise<StoneReading | "unreadable" | null> {
  const picture = await sharp(file, { limitInputPixels: 150_000_000 }).autoOrient().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer().catch(() => null);
  if (!picture) return "unreadable";
  let text: string | null = null;
  if (family) {
    if (await isSwitchedOff(family)) return null;
    const chosen = await getFamilyOcrProvider(family);
    if (chosen && chosen.name !== "tesseract") text = (await chosen.recognize({ buffer: picture, mimeType: "image/jpeg" })).rawText;
    else text = await askModel(family, userId, picture);
  }
  if (text === null) {
    if (!(await canReadHere())) return null;
    text = (await readHere(picture)).rawText;
  }
  return { rawText: text.trim(), suggested: extractGraveDetails(text) };
}
