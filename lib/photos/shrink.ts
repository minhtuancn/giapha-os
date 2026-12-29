/** Draws a picture upright, at most `longest` wide or high; `width` and `height` are its own. Null when the browser cannot open it. */
export async function drawPhoto(file: File, longest: number): Promise<{ canvas: HTMLCanvasElement; width: number; height: number } | null> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = picture;
    const scale = Math.min(1, longest / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return { canvas, width, height };
  } catch {
    return null;
  }
}

/**
 * A smaller copy, upright, for a slow connection out in the fields; also turns the
 * format of iPhones into one the server reads. The file itself when the browser
 * cannot open it: the server decides then.
 */
export async function shrinkPhoto(file: File, longest: number): Promise<Blob> {
  const drawn = await drawPhoto(file, longest);
  return (drawn && (await new Promise<Blob | null>((resolve) => drawn.canvas.toBlob(resolve, "image/jpeg", 0.88)))) ?? file;
}
