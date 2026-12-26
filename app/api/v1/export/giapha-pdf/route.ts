import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getPublicShare } from "@/lib/family/public-share";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest, NextResponse } from "next/server";
import { registerPdfFonts, setBodyFont, setBoldFont, setMonoFont } from "@/lib/export/pdfFonts";
import { buildTree, renderTreeText, paginateLines } from "@/lib/export/traditionalGiaPha";
import type { Person, Relationship } from "@/types";
import QRCode from "qrcode";

/**
 * Xuất Gia Phả PDF — bản đầy đủ cho in sách.
 *
 * Queries: rootId (gốc cây), branchId, genFrom, genTo, hideDau, hideRe,
 * hideNu, size, orientation. Nội dung: cover + hướng dẫn + thống kê từ gốc
 * được chọn (tổng/nam/nữ/cặp đôi/độc thân <40/trẻ em/người cao tuổi) + cây
 * theo nhánh/sơ đồ + QR public + số trang + căn lề.
 */

const PAPER_SIZES: Record<string, [number, number]> = {
  a4: [210, 297],
  a3: [297, 420],
  a2: [420, 594],
  a1: [594, 841],
  a0: [841, 1189],
};

interface Stats {
  total: number;
  male: number;
  female: number;
  couples: number;
  singleUnder40: number;
  childrenUnder15: number;
  elderlyOver70: number;
}

function computeStats(persons: Person[], relationships: Relationship[]): Stats {
  const now = new Date().getFullYear();
  const marriedIds = new Set<string>();
  const coupleSet = new Set<string>();
  relationships.forEach((r) => {
    if (r.type === "marriage" || r.type === "spouse") {
      marriedIds.add(r.person_a);
      marriedIds.add(r.person_b);
      const [a, b] = [r.person_a, r.person_b].sort();
      coupleSet.add(`${a}|${b}`);
    }
  });

  let male = 0, female = 0, singleUnder40 = 0, childrenUnder15 = 0, elderlyOver70 = 0;
  for (const p of persons) {
    if (p.gender === "male") male++;
    if (p.gender === "female") female++;
    const age = p.birth_year ? now - p.birth_year : null;
    if (age !== null && age < 40 && !marriedIds.has(p.id)) singleUnder40++;
    if (age !== null && age < 15) childrenUnder15++;
    if (age !== null && age > 70) elderlyOver70++;
  }

  return {
    total: persons.length,
    male,
    female,
    couples: coupleSet.size,
    singleUnder40,
    childrenUnder15,
    elderlyOver70,
  };
}

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(req, "GET, OPTIONS") });
}

export async function GET(req: NextRequest) {
  const familyId = req.headers.get("x-family-id") || undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const rootId = sp.get("rootId") || undefined;
    const branchId = sp.get("branchId") || undefined;
    const genFrom = Number(sp.get("genFrom")) || 1;
    const genTo = Number(sp.get("genTo")) || 99;
    const hideDau = sp.get("hideDau") === "true";
    const hideRe = sp.get("hideRe") === "true";
    const hideNu = sp.get("hideNu") === "true";
    const size = (sp.get("size") || "a4") as keyof typeof PAPER_SIZES;
    const orientation = (sp.get("orientation") || "portrait") as "portrait" | "landscape";
    const familyName = sp.get("familyName") || "";

    const db = getDb(tenantScope(auth));
    const [familiesRes, personsRes, relsRes, share] = await Promise.all([
      familyId
        ? db.from("families").select("name, description").eq("id", familyId).execute()
        : Promise.resolve({ data: null } as any),
      db.from("persons").select("*").execute(),
      db.from("relationships").select("*").execute(),
      familyId ? getPublicShare(familyId) : null,
    ]);

    if (personsRes.error || relsRes.error) {
      return NextResponse.json({ error: "Lỗi khi truy vấn dữ liệu" }, { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") });
    }

    let persons = (personsRes.data ?? []) as Person[];
    let relationships = (relsRes.data ?? []) as Relationship[];
    const famData = (familiesRes?.data as { name?: string; description?: string | null }[] | null) ?? [];
    const resolvedName = familyName || famData[0]?.name || "Gia Phả Dòng Họ";
    const familySummary = famData[0]?.description || "";

    // Branch scope
    if (branchId) {
      persons = persons.filter((p) => p.branch_id === branchId);
      const ids = new Set(persons.map((p) => p.id));
      relationships = relationships.filter((r) => ids.has(r.person_a) && ids.has(r.person_b));
    }

    // Root subtree (gốc được chọn — ví dụ ông bà Đoàn Văn Dung)
    if (rootId) {
      const childrenMap = new Map<string, string[]>();
      const spouseMap = new Map<string, string[]>();
      for (const r of relationships) {
        if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
          const arr = childrenMap.get(r.person_a) ?? [];
          arr.push(r.person_b);
          childrenMap.set(r.person_a, arr);
        } else if (r.type === "marriage" || r.type === "spouse") {
          const a = spouseMap.get(r.person_a) ?? [];
          a.push(r.person_b);
          spouseMap.set(r.person_a, a);
          const b = spouseMap.get(r.person_b) ?? [];
          b.push(r.person_a);
          spouseMap.set(r.person_b, b);
        }
      }
      const personIds = new Set<string>();
      const queue = [rootId];
      while (queue.length > 0 && personIds.size < 10_000) {
        const current = queue.shift()!;
        if (personIds.has(current)) continue;
        personIds.add(current);
        for (const sid of spouseMap.get(current) ?? []) {
          if (!personIds.has(sid)) { personIds.add(sid); queue.push(sid); }
        }
        for (const cid of childrenMap.get(current) ?? []) queue.push(cid);
      }
      persons = persons.filter((p) => personIds.has(p.id));
      relationships = relationships.filter((r) => personIds.has(r.person_a) && personIds.has(r.person_b));
    }

    // Generation range (đời từ X đến Y)
    const personById = new Map(persons.map((p) => [p.id, p]));
    const generationById = new Map<string, number>();
    const childOf = new Map<string, string>();
    for (const r of relationships) {
      if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
        childOf.set(r.person_b, r.person_a);
      }
    }
    const getGen = (id: string, seen = new Set<string>()): number => {
      if (generationById.has(id)) return generationById.get(id)!;
      if (seen.has(id)) return 0;
      seen.add(id);
      const parentId = childOf.get(id);
      const gen = parentId && personById.has(parentId) ? getGen(parentId, seen) + 1 : 1;
      generationById.set(id, gen);
      return gen;
    };
    const filtered = persons.filter((p) => {
      const gen = getGen(p.id);
      return gen >= genFrom && gen <= genTo;
    });
    const filteredIds = new Set(filtered.map((p) => p.id));
    const filteredRels = relationships.filter((r) => filteredIds.has(r.person_a) && filteredIds.has(r.person_b));

    // Ẩn dâu / rể / nữ
    let finalPersons = filtered;
    if (hideDau || hideRe) {
      finalPersons = finalPersons.filter((p) => {
        if (hideDau && p.is_in_law && p.gender === "female") return false;
        if (hideRe && p.is_in_law && p.gender === "male") return false;
        return true;
      });
    }
    if (hideNu) finalPersons = finalPersons.filter((p) => p.gender !== "female");
    const finalIds = new Set(finalPersons.map((p) => p.id));
    const finalRels = filteredRels.filter((r) => finalIds.has(r.person_a) && finalIds.has(r.person_b));

    // Thống kê từ cây gốc được chọn
    const stats = computeStats(finalPersons, finalRels);

    // Cây theo nhánh / sơ đồ
    const tree = buildTree(finalPersons, finalRels);
    const lines = renderTreeText(tree);

    // QR public link
    const shareToken = share?.enabled ? share.token : null;
    const origin = req.nextUrl.origin;
    const publicUrl = shareToken
      ? `${origin}/public/${shareToken}/tree${branchId ? `?branchId=${branchId}` : ""}`
      : "";
    const qrDataUrl = publicUrl ? await QRCode.toDataURL(publicUrl, { width: 260, margin: 1 }) : "";

    // ── Render PDF ──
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
    const margin = 18;
    const contentW = pageW - margin * 2;

    // ── Cover ──
    doc.setFillColor(245, 240, 230);
    doc.rect(0, 0, pageW, pageH, "F");
    doc.setDrawColor(180, 140, 80);
    doc.setLineWidth(0.8);
    doc.rect(10, 10, pageW - 20, pageH - 20);
    doc.setLineWidth(0.3);
    doc.rect(13, 13, pageW - 26, pageH - 26);
    setBoldFont(doc);
    doc.setFontSize(30);
    doc.setTextColor(100, 70, 20);
    doc.text(resolvedName, pageW / 2, 80, { align: "center" });
    doc.setFontSize(16);
    doc.setTextColor(150, 100, 40);
    doc.text("GIA PHẢ DÒNG HỌ", pageW / 2, 96, { align: "center" });
    if (familySummary) {
      setBodyFont(doc);
      doc.setFontSize(10);
      doc.setTextColor(110, 85, 45);
      const summaryLines = doc.splitTextToSize(familySummary, contentW * 0.7);
      let sy = 120;
      for (const line of summaryLines.slice(0, 8)) {
        doc.text(line, pageW / 2, sy, { align: "center" });
        sy += 6;
      }
    }
    setBodyFont(doc);
    doc.setFontSize(10);
    doc.setTextColor(140, 110, 60);
    doc.text(`Xuất ngày: ${new Date().toLocaleDateString("vi-VN")}`, pageW / 2, pageH - 30, { align: "center" });

    // ── Trang hướng dẫn ──
    doc.addPage();
    setBoldFont(doc);
    doc.setFontSize(14);
    doc.setTextColor(100, 70, 20);
    doc.text("HƯỚNG DẪN SỬ DỤNG", margin, 25);
    doc.setDrawColor(180, 140, 80);
    doc.setLineWidth(0.4);
    doc.line(margin, 29, pageW - margin, 29);
    setBodyFont(doc);
    doc.setFontSize(10);
    doc.setTextColor(60, 50, 30);
    const guideLines = [
      "1. Cây gia phả được tổ chức theo thứ bậc: tổ tiên ở trên, con cháu ở dưới.",
      "2. Ký hiệu ─┬─ nối người với vợ/chồng; ├─/└─ nối cha mẹ với con cái.",
      "3. Số đứng trước tên là số thứ tự đời (thế hệ).",
      "4. Thông tin thống kê ở trang sau tổng hợp từ chính gốc cây đã chọn.",
      "5. Mã QR ở trang cuối dẫn tới bản xem công khai của nhánh được chọn.",
      "6. Người chưa có ngày sinh/mất vẫn được liệt kê (không tính tuổi).",
    ];
    let gy = 36;
    for (const g of guideLines) {
      doc.text(g, margin, gy);
      gy += 7;
    }

    // ── Trang thống kê ──
    doc.addPage();
    setBoldFont(doc);
    doc.setFontSize(14);
    doc.setTextColor(100, 70, 20);
    doc.text("THỐNG KÊ GIA PHẢ", margin, 25);
    doc.setDrawColor(180, 140, 80);
    doc.line(margin, 29, pageW - margin, 29);
    const statRows: Array<[string, string]> = [
      ["Tổng số thành viên", String(stats.total)],
      ["Nam", String(stats.male)],
      ["Nữ", String(stats.female)],
      ["Số cặp vợ chồng", String(stats.couples)],
      ["Người dưới 40 chưa lập gia đình", String(stats.singleUnder40)],
      ["Trẻ em (dưới 15 tuổi)", String(stats.childrenUnder15)],
      ["Người cao tuổi (trên 70 tuổi)", String(stats.elderlyOver70)],
    ];
    let sy = 38;
    statRows.forEach(([label, value], i) => {
      if (i % 2 === 0) {
        doc.setFillColor(252, 249, 244);
        doc.rect(margin, sy - 4, contentW, 9, "F");
      }
      setBodyFont(doc);
      doc.setFontSize(10);
      doc.setTextColor(60, 50, 30);
      doc.text(label, margin + 4, sy);
      setBoldFont(doc);
      doc.text(value, pageW - margin - 4, sy, { align: "right" });
      sy += 11;
    });
    // Ghi chú độ tuổi
    setBodyFont(doc);
    doc.setFontSize(9);
    doc.setTextColor(140, 120, 90);
    doc.text("* Tuổi ước tính theo năm sinh dương lịch; người chưa có năm sinh không tính.", margin, sy + 6);

    // ── Cây gia phả ──
    doc.addPage();
    setBoldFont(doc);
    doc.setFontSize(14);
    doc.setTextColor(100, 70, 20);
    doc.text("SƠ ĐỒ CÂY GIA PHẢ", margin, 25);
    doc.setDrawColor(180, 140, 80);
    doc.line(margin, 29, pageW - margin, 29);
    let y = 38;
    const lineSpacing = 7;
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
        doc.text(line.text || "─", margin, y);
        y += lineSpacing;
      }
    }

    // ── Trang QR ──
    if (qrDataUrl) {
      doc.addPage();
      setBoldFont(doc);
      doc.setFontSize(14);
      doc.setTextColor(100, 70, 20);
      doc.text("CHIA SẺ NHÁNH GIA PHẢ", margin, 30);
      setBodyFont(doc);
      doc.setFontSize(10);
      doc.setTextColor(60, 50, 30);
      doc.text("Quét mã QR để xem nhánh dòng họ này trên web (không cần đăng nhập):", margin, 38);
      const qrSize = Math.min(60, pageW / 3);
      const qrX = (pageW - qrSize) / 2;
      const qrY = 48;
      doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
      setBodyFont(doc);
      doc.setFontSize(8);
      doc.setTextColor(120, 100, 70);
      doc.text(publicUrl, pageW / 2, qrY + qrSize + 10, { align: "center" });
    }

    // ── Số trang + footer ──
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      setBodyFont(doc);
      doc.setFontSize(8);
      doc.setTextColor(160, 140, 100);
      doc.text(`Trang ${i}/${totalPages}`, pageW - margin, pageH - 8, { align: "right" });
      doc.text(resolvedName, margin, pageH - 8);
    }

    const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        ...getCorsHeaders(req, "GET, OPTIONS"),
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="gia-pha-${new Date().toISOString().split("T")[0]}.pdf"`,
      },
    });
  } catch (err) {
    console.error("GiaPha PDF export error:", err);
    return NextResponse.json({ error: "Lỗi khi xuất PDF" }, { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }
}
