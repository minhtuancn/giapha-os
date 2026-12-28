"use client";

// Turns sheets into pixels and into a PDF. Both use the same font files, so
// what the preview shows is what the printer gets.
import type { jsPDF } from "jspdf";
import { type Mark, type Measure, place, type Sheet } from "./sheet";

const FONT = "Publication";
const FILES = { normal: "/fonts/BeVietnamPro-Regular.ttf", bold: "/fonts/BeVietnamPro-Bold.ttf" } as const;
/** Mobile Safari refuses larger canvases. */
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 8000;
/** No PDF page may be longer than 200 inches. */
const MAX_PAGE = 5000;

let fonts: Promise<Record<keyof typeof FILES, ArrayBuffer>> | null = null;

function loadFonts() {
  fonts ??= Promise.all(
    (["normal", "bold"] as const).map(async (weight) => {
      const response = await fetch(FILES[weight]);
      if (!response.ok) throw new Error(`Font ${FILES[weight]}: ${response.status}`);
      const bytes = await response.arrayBuffer();
      document.fonts.add(await new FontFace(FONT, bytes, { weight }).load());
      return bytes;
    }),
  )
    .then(([normal, bold]) => ({ normal, bold }))
    .catch((error) => {
      fonts = null;
      throw error;
    });
  return fonts;
}

export async function loadMeasure(): Promise<Measure> {
  await loadFonts();
  const context = document.createElement("canvas").getContext("2d")!;
  const known = new Map<string, number>();
  return (text, size, bold = false) => {
    const key = `${bold}${text}`;
    let width = known.get(key);
    if (width === undefined) {
      context.font = `${bold ? "bold" : "normal"} 100px ${FONT}`;
      width = context.measureText(text).width / 100;
      known.set(key, width);
    }
    return width * size;
  };
}

function paint(context: CanvasRenderingContext2D, mark: Mark) {
  if (mark.kind === "text") {
    context.font = `${mark.bold ? "bold" : "normal"} ${mark.size}px ${FONT}`;
    context.textAlign = mark.align ?? "left";
    context.fillStyle = mark.color;
    context.fillText(mark.text, mark.x, mark.y);
    return;
  }
  context.beginPath();
  if (mark.kind === "path") mark.points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
  else if (mark.radius) {
    const { x, y, width, height } = mark;
    const radius = Math.min(mark.radius, width / 2, height / 2);
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  } else context.rect(mark.x, mark.y, mark.width, mark.height);
  if (mark.fill) {
    context.fillStyle = mark.fill;
    context.fill();
  }
  if (mark.stroke) {
    context.strokeStyle = mark.stroke;
    context.lineWidth = mark.line ?? 0.2;
    context.stroke();
  }
}

/** Draws a sheet as wide as asked for, or as large as a browser can. */
export function drawSheet(canvas: HTMLCanvasElement, { width, height, marks }: Sheet, pixels: number) {
  const scale = Math.min(pixels / width, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  for (const mark of marks) paint(context, mark);
}

/** A sheet as a PNG picture with 200 dots per inch, or 1400 dots wide when it is small. */
export async function toPicture(sheet: Sheet): Promise<Blob> {
  const canvas = document.createElement("canvas");
  drawSheet(canvas, sheet, Math.max(1400, (sheet.width / 25.4) * 200));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("The picture is too large for this browser");
  return blob;
}

function base64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let text = "";
  for (let at = 0; at < view.length; at += 0x8000) text += String.fromCharCode(...view.subarray(at, at + 0x8000));
  return btoa(text);
}

function write(doc: jsPDF, mark: Mark) {
  if (mark.kind === "text") {
    doc.setFont(FONT, mark.bold ? "bold" : "normal");
    doc.setFontSize((mark.size * 72) / 25.4);
    doc.setTextColor(mark.color);
    doc.text(mark.text, mark.x, mark.y, { align: mark.align ?? "left" });
    return;
  }
  if (mark.fill) doc.setFillColor(mark.fill);
  if (mark.stroke) {
    doc.setDrawColor(mark.stroke);
    doc.setLineWidth(mark.line ?? 0.2);
  }
  const style = mark.fill && mark.stroke ? "FD" : mark.fill ? "F" : "S";
  if (mark.kind === "path") {
    const [[x, y], ...rest] = mark.points;
    const steps = rest.map(([toX, toY], index) => [toX - mark.points[index][0], toY - mark.points[index][1]]);
    doc.lines(steps, x, y, [1, 1], style);
  } else if (mark.radius) {
    const radius = Math.min(mark.radius, mark.width / 2, mark.height / 2);
    doc.roundedRect(mark.x, mark.y, mark.width, mark.height, radius, radius, style);
  } else doc.rect(mark.x, mark.y, mark.width, mark.height, style);
}

export async function toPdf(sheets: Sheet[], title: string): Promise<Blob> {
  const [{ jsPDF: Pdf }, { normal, bold }] = await Promise.all([import("jspdf"), loadFonts()]);
  const scale = (sheet: Sheet) => Math.min(1, MAX_PAGE / Math.max(sheet.width, sheet.height));
  const page = (sheet: Sheet) => [sheet.width * scale(sheet), sheet.height * scale(sheet)];
  const turn = (sheet: Sheet) => (sheet.width > sheet.height ? "landscape" : "portrait");
  const doc = new Pdf({ unit: "mm", format: page(sheets[0]), orientation: turn(sheets[0]), compress: true });
  for (const [weight, bytes] of [["normal", normal], ["bold", bold]] as const) {
    doc.addFileToVFS(`${weight}.ttf`, base64(bytes));
    doc.addFont(`${weight}.ttf`, FONT, weight);
  }
  doc.setProperties({ title });
  sheets.forEach((sheet, index) => {
    if (index) doc.addPage(page(sheet), turn(sheet));
    const size = scale(sheet);
    for (const mark of sheet.marks) write(doc, size === 1 ? mark : place(mark, 0, 0, size));
  });
  return doc.output("blob");
}
