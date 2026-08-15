/**
 * PDF font registration for server-side jsPDF exports.
 *
 * Vietnamese diacritics (ệ, ạ, ỗ, ợ …) are NOT part of jsPDF's built-in
 * WinAnsi fonts (helvetica/courier), so any PDF containing Vietnamese names
 * must embed a TTF with full Vietnamese coverage.
 *
 * - BeVietnamPro: beautiful Vietnamese UI font (regular + bold)
 * - DejaVuSansMono: monospace WITH box-drawing glyphs (└ ├ │ ─) for the
 *   traditional tree connectors
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { jsPDF } from "jspdf";

export type JsPdfLike = jsPDF;

const FONT_DIR = resolve(process.cwd(), "public", "fonts");

function base64Of(fileName: string): string {
  return readFileSync(resolve(FONT_DIR, fileName)).toString("base64");
}

/**
 * Registers BeVietnamPro (regular + bold) and DejaVuSansMono on a jsPDF doc.
 * Safe to call multiple times (jsPDF tolerates re-registration).
 */
export function registerPdfFonts(doc: JsPdfLike): void {
  doc.addFileToVFS("BeVietnamPro-Regular.ttf", base64Of("BeVietnamPro-Regular.ttf"));
  doc.addFileToVFS("BeVietnamPro-Bold.ttf", base64Of("BeVietnamPro-Bold.ttf"));
  doc.addFileToVFS("DejaVuSansMono.ttf", base64Of("DejaVuSansMono.ttf"));
  doc.addFont("BeVietnamPro-Regular.ttf", "BeVietnamPro", "normal");
  doc.addFont("BeVietnamPro-Bold.ttf", "BeVietnamPro", "bold");
  doc.addFont("DejaVuSansMono.ttf", "DejaVuMono", "normal");
}

/** Convenience: set the body font (Vietnamese-capable, sans-serif). */
export function setBodyFont(doc: JsPdfLike): void {
  doc.setFont("BeVietnamPro", "normal");
}

/** Convenience: set the bold body font. */
export function setBoldFont(doc: JsPdfLike): void {
  doc.setFont("BeVietnamPro", "bold");
}

/** Convenience: monospace font with box-drawing support (tree connectors). */
export function setMonoFont(doc: JsPdfLike): void {
  doc.setFont("DejaVuMono", "normal");
}
