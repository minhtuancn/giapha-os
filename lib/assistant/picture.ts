/** Where the letters read from a picture begin in a stored question. */
export const PICTURE_MARK = "\n\n[Chữ đọc từ ảnh]\n";
/** An outside service is not told what a picture says: it may name the living. */
export const PICTURE_KEPT = "\n\n[Người dùng gửi kèm một ảnh. Chữ trên ảnh chỉ mô hình riêng của dòng họ hoặc của máy chủ được xem, nên ở đây không có.]";
/** Long enough for a full page of a family book; a picture of more is cut. */
export const MAX_PICTURE_TEXT = 8000;
/** The picture as sent: a JPEG the browser made small, as a data address. */
export const MAX_PICTURE_SENT = 6_000_000;

/** The question with what the picture says, as kept with the talk and told to a model of our own. */
export function withPicture(message: string, letters: string): string {
  const text = letters.trim().slice(0, MAX_PICTURE_TEXT) || "(không đọc được chữ nào)";
  return `${message}${PICTURE_MARK}${text}`;
}

/** The question, and what the picture with it said, if one was sent. */
export function splitPicture(content: string): { words: string; picture: string | null } {
  const at = content.indexOf(PICTURE_MARK);
  return at < 0 ? { words: content, picture: null } : { words: content.slice(0, at), picture: content.slice(at + PICTURE_MARK.length) };
}

/** The bytes of a JPEG, PNG or WebP picture sent as a data address; null for anything else. */
export function pictureBytes(sent: unknown): Buffer | null {
  if (typeof sent !== "string" || sent.length > MAX_PICTURE_SENT) return null;
  const found = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(sent);
  return found ? Buffer.from(found[2], "base64") : null;
}
