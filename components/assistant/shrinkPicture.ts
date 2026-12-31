/** Long side of a picture sent to the assistant: enough for the letters of a page, small on a phone's data. */
const LONGEST = 1600;

/** The picture as the browser draws it, the right way up; some browsers know only the second way. */
async function drawable(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; done: () => void } | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (bitmap) return { image: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  const address = URL.createObjectURL(file);
  const image = new Image();
  image.src = address;
  const loaded = await image.decode().then(() => true, () => false);
  if (!loaded) {
    URL.revokeObjectURL(address);
    return null;
  }
  return { image, width: image.naturalWidth, height: image.naturalHeight, done: () => URL.revokeObjectURL(address) };
}

/** A photo from the camera or the files, made small, as a JPEG data address. */
export async function shrinkPicture(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  const picture = await drawable(file);
  if (!picture || !picture.width || !picture.height) return null;
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const pen = canvas.getContext("2d");
  if (!pen) return picture.done(), null;
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture.image, 0, 0, canvas.width, canvas.height);
  picture.done();
  return canvas.toDataURL("image/jpeg", 0.85);
}
