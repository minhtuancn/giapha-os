import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest, NextResponse } from "next/server";
import { buildTree, renderTreeText, paginateLines } from "@/lib/export/traditionalGiaPha";
import { registerPdfFonts, setBodyFont, setBoldFont, setMonoFont } from "@/lib/export/pdfFonts";
import type { Person, Relationship } from "@/types";

export const runtime = "nodejs";

/**
 * GET /api/v1/export/traditional?rootId=xxx&familyName=xxx
 *
 * Generates a traditional Vietnamese genealogical tree layout PDF.
 * Shows hierarchical structure with numbered generations, names,
 * spouse relationships, and parent-child tree connectors.
 */
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req, "GET, OPTIONS"),
  });
}

export async function GET(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(req, "GET, OPTIONS") }
    );
  }

  // Only owner/admin/editor can export (family owners are the top role)
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: getCorsHeaders(req, "GET, OPTIONS") }
    );
  }

  try {
    const rootId = req.nextUrl.searchParams.get("rootId");
    const branchId = req.nextUrl.searchParams.get("branchId") || undefined;
    const size = (req.nextUrl.searchParams.get("size") || "a4") as "a4" | "a3" | "a2" | "a1" | "a0";
    const orientation = (req.nextUrl.searchParams.get("orientation") || "portrait") as "portrait" | "landscape";
    let familyName = req.nextUrl.searchParams.get("familyName") || "";
    let familySummary = "";
    const db = getDb(tenantScope(auth));

    // Resolve the family name + summary from the DB when not passed
    // explicitly (the client may not know them — keeps the cover accurate).
    if (familyId) {
      const famRes = await db.from("families").select("name, description").eq("id", familyId).execute();
      const famData = (famRes.data as { name?: string; description?: string | null }[] | null) ?? [];
      if (!familyName) familyName = famData[0]?.name || "";
      familySummary = famData[0]?.description || "";
    }
    familyName ||= "Gia Phả Dòng Họ";

    // Fetch persons and relationships
    const [personsRes, relsRes] = await Promise.all([
      db.from("persons").select("*").execute(),
      db.from("relationships").select("*").execute(),
    ]);

    if (personsRes.error || relsRes.error) {
      return NextResponse.json(
        { error: "Lỗi khi truy vấn dữ liệu" },
        { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") }
      );
    }

    let persons = (personsRes.data ?? []) as Person[];
    let relationships = (relsRes.data ?? []) as Relationship[];

    // Export one chi only: keep members assigned to the selected branch.
    // (Tree depth filtering below still applies when rootId is also given.)
    if (branchId) {
      const branchIds = new Set([branchId]);
      persons = persons.filter((p) => p.branch_id && branchIds.has(p.branch_id));
      const ids = new Set(persons.map((p) => p.id));
      relationships = relationships.filter(
        (r) => ids.has(r.person_a) && ids.has(r.person_b),
      );
    }

    // Filter subtree if rootId provided
    if (rootId) {
      const childrenMap = new Map<string, string[]>();
      const spouseMap = new Map<string, string[]>();
      for (const r of relationships) {
        if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
          (childrenMap.get(r.person_a) ?? childrenMap.set(r.person_a, []).get(r.person_a)!).push(r.person_b);
        } else if (r.type === "marriage" || r.type === "spouse") {
          (spouseMap.get(r.person_a) ?? spouseMap.set(r.person_a, []).get(r.person_a)!).push(r.person_b);
          (spouseMap.get(r.person_b) ?? spouseMap.set(r.person_b, []).get(r.person_b)!).push(r.person_a);
        }
      }

      const personIds = new Set<string>();
      const queue = [rootId];
      while (queue.length > 0 && personIds.size < 10_000) {
        const current = queue.shift()!;
        if (personIds.has(current)) continue;
        personIds.add(current);
        for (const sid of spouseMap.get(current) ?? []) {
          if (!personIds.has(sid)) {
            personIds.add(sid);
            queue.push(sid);
          }
        }
        for (const cid of childrenMap.get(current) ?? []) queue.push(cid);
      }

      persons = persons.filter((p) => personIds.has(p.id));
      relationships = relationships.filter(
        (r) => personIds.has(r.person_a) && personIds.has(r.person_b),
      );
    }

    // Build tree structure
    const tree = buildTree(persons, relationships);

    // Render tree text lines
    const lines = renderTreeText(tree);

    // Generate PDF using jspdf
    const PAPER_SIZES: Record<string, [number, number]> = {
      a4: [210, 297],
      a3: [297, 420],
      a2: [420, 594],
      a1: [594, 841],
      a0: [841, 1189],
    };
    const base = PAPER_SIZES[size] ?? PAPER_SIZES.a4;
    const { default: jsPDF } = await import("jspdf");
    const doc = new jsPDF({
      orientation,
      unit: "mm",
      format: [orientation === "landscape" ? base[1] : base[0], orientation === "landscape" ? base[0] : base[1]],
    });
    registerPdfFonts(doc);

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentW = pageW - margin * 2;
    let y = 0;

    // ── Cover Page ──
    doc.setFillColor(245, 240, 230);
    doc.rect(0, 0, pageW, pageH, "F");

    doc.setDrawColor(180, 140, 80);
    doc.setLineWidth(0.8);
    doc.rect(10, 10, pageW - 20, pageH - 20);
    doc.setLineWidth(0.3);
    doc.rect(13, 13, pageW - 26, pageH - 26);

    setBoldFont(doc);
    doc.setFontSize(28);
    doc.setTextColor(100, 70, 20);
    doc.text(familyName, pageW / 2, 80, { align: "center" });

    doc.setFontSize(14);
    setBodyFont(doc);
    doc.setTextColor(120, 90, 40);
    doc.text("SƠ ĐỒ GIA PHẢ", pageW / 2, 96, { align: "center" });

    // Decorated summary of the clan (family description)
    let statsY = 116;
    if (familySummary) {
      doc.setDrawColor(180, 140, 80);
      doc.setLineWidth(0.3);
      doc.line(pageW / 2 - 30, statsY, pageW / 2 + 30, statsY);
      doc.setFontSize(10);
      doc.setTextColor(110, 85, 45);
      const summaryLines = doc.splitTextToSize(familySummary, contentW * 0.7);
      let sy = statsY + 8;
      for (const line of summaryLines.slice(0, 6)) {
        doc.text(line, pageW / 2, sy, { align: "center" });
        sy += 5.5;
      }
      statsY = sy + 10;
    }

    doc.setFontSize(11);
    doc.setTextColor(80, 60, 30);
    const stats = [
      `Tổng số thành viên: ${persons.length}`,
      `Số thế hệ: ${new Set(persons.map((p) => p.generation).filter(Boolean)).size}`,
      `Số mối quan hệ: ${relationships.length}`,
      `Số gốc: ${tree.length}`,
    ];
    stats.forEach((line, i) => {
      doc.text(line, pageW / 2, statsY + i * 10, { align: "center" });
    });

    doc.setFontSize(10);
    doc.setTextColor(140, 110, 60);
    doc.text(`Xuất ngày: ${new Date().toLocaleDateString("vi-VN")}`, pageW / 2, pageH - 30, { align: "center" });

    // ── Tree Pages ──
    doc.addPage();
    doc.setFillColor(180, 140, 80);
    doc.rect(margin, 15, contentW, 8, "F");
    setBoldFont(doc);
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text("SƠ ĐỒ CÂY GIA PHẢ", margin + 4, 21);
    y = 32;

    const lineSpacing = 7; // mm between lines
    const maxLinesPerPage = Math.floor((pageH - margin - y) / lineSpacing);
    const pages = paginateLines(lines, maxLinesPerPage);

    for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
      if (pageIdx > 0) {
        doc.addPage();
        y = 25;
      }

      const pageLines = pages[pageIdx];
      setMonoFont(doc);
      doc.setTextColor(40, 30, 10);

      // Auto-shrink the monospace font so deep branches with long names
      // are never clipped at the right margin (scaling all lines together
      // keeps the box-drawing connectors aligned).
      let fontSize = 9;
      let maxLineWidth = 0;
      for (const line of pageLines) {
        const w = doc.getTextWidth(line.text || "─");
        if (w > maxLineWidth) maxLineWidth = w;
      }
      if (maxLineWidth > contentW) {
        fontSize = Math.max(6, (9 * contentW) / maxLineWidth);
      }
      doc.setFontSize(fontSize);

      for (const line of pageLines) {
        // Use monospace font for tree connectors to align properly
        doc.text(line.text || "─", margin, y);
        y += lineSpacing;
      }

      // Page number
      setBodyFont(doc);
      doc.setFontSize(8);
      doc.setTextColor(160, 140, 100);
      doc.text(`Trang ${pageIdx + 1}/${pages.length}`, pageW - margin, pageH - 8, { align: "right" });
    }

    // Return as PDF blob
    const pdfBuffer = doc.output("arraybuffer");
    const pdfBuffer2 = Buffer.from(pdfBuffer);

    return new NextResponse(pdfBuffer2, {
      status: 200,
      headers: {
        ...getCorsHeaders(req, "GET, OPTIONS"),
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="gia-pha-${new Date().toISOString().split("T")[0]}.pdf"`,
      },
    });
  } catch (err) {
    console.error("Traditional PDF export error:", err);
    return NextResponse.json(
      { error: "Lỗi khi xuất PDF" },
      { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") }
    );
  }
}
