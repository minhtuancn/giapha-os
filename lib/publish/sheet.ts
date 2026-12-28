// A publication is a list of sheets, and a sheet is a list of marks in
// millimetres. The preview, the PDF and the picture draw the same marks.

export type Mark =
  | { kind: "rect"; x: number; y: number; width: number; height: number; fill?: string; stroke?: string; line?: number; radius?: number }
  /** An open line, or a filled shape. */
  | { kind: "path"; points: Array<[number, number]>; stroke?: string; line?: number; fill?: string }
  /** `y` is the baseline. */
  | { kind: "text"; x: number; y: number; text: string; size: number; color: string; bold?: boolean; align?: "center" | "right" };

export interface Sheet {
  width: number;
  height: number;
  marks: Mark[];
}

/** Width of a text in millimetres. */
export type Measure = (text: string, size: number, bold?: boolean) => number;

/** Breaks a text at its ordinary spaces so that every line fits. A single long word stays whole. */
export function wrap(text: string, width: number, size: number, measure: Measure, bold = false): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/[ \t\r\n]+/)) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`, size, bold) <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** The text, or its beginning with an ellipsis. */
export function clip(text: string, width: number, size: number, measure: Measure, bold = false): string {
  if (measure(text, size, bold) <= width) return text;
  let end = text.length - 1;
  while (end > 1 && measure(`${text.slice(0, end).trimEnd()}…`, size, bold) > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

/** The same mark somewhere else and in another size. */
export function place(mark: Mark, dx: number, dy: number, scale = 1): Mark {
  switch (mark.kind) {
    case "rect":
      return {
        ...mark,
        x: mark.x * scale + dx,
        y: mark.y * scale + dy,
        width: mark.width * scale,
        height: mark.height * scale,
        line: mark.line && mark.line * scale,
        radius: mark.radius && mark.radius * scale,
      };
    case "path":
      return { ...mark, points: mark.points.map(([x, y]) => [x * scale + dx, y * scale + dy]), line: mark.line && mark.line * scale };
    case "text":
      return { ...mark, x: mark.x * scale + dx, y: mark.y * scale + dy, size: mark.size * scale };
  }
}
