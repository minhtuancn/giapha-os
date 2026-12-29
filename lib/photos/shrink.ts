/**
 * A smaller copy, upright, for a slow connection out in the fields; also turns the
 * format of iPhones into one the server reads. The file itself when the browser
 * cannot open it: the server decides then.
 */
export async function shrinkPhoto(file: File, longest: number): Promise<Blob> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88))) ?? file;
  } catch {
    return file;
  }
}
