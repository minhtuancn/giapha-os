"use client";

import { Person, Relationship } from "@/types";
import {BookOpenText, CaretDown, CaretUp, Download, CircleNotch, GearSix, TreeEvergreen} from "@phosphor-icons/react"
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { customFetch } from "@/utils/api/fetch";

interface Props {
  persons: Person[];
  relationships: Relationship[];
  familyName?: string;
}

/** BFS to find all descendant IDs (inclusive) of a root person */
function getSubtreeIds(rootId: string, relationships: Relationship[], maxDepth: number): Set<string> {
  const childrenMap = new Map<string, string[]>();
  for (const r of relationships) {
    if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
      const children = childrenMap.get(r.person_a) ?? [];
      children.push(r.person_b);
      childrenMap.set(r.person_a, children);
    }
  }
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];
  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    if (depth < maxDepth) {
      for (const child of childrenMap.get(id) ?? []) {
        queue.push({ id: child, depth: depth + 1 });
      }
    }
  }
  return visited;
}

/** Base64-encode an ArrayBuffer in chunks (avoids call-stack overflow). */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

/** Register BeVietnamPro (regular + bold) on a jsPDF doc so Vietnamese diacritics render. */
async function registerVietnameseFonts(doc: {
  addFileToVFS: (name: string, data: string) => void;
  addFont: (file: string, name: string, style: string) => void;
  setFont: (name: string, style: string) => void;
}): Promise<void> {
  const [regular, bold] = await Promise.all([
    fetch("/fonts/BeVietnamPro-Regular.ttf").then((r) => r.arrayBuffer()),
    fetch("/fonts/BeVietnamPro-Bold.ttf").then((r) => r.arrayBuffer()),
  ]);
  doc.addFileToVFS("BeVietnamPro-Regular.ttf", arrayBufferToBase64(regular));
  doc.addFileToVFS("BeVietnamPro-Bold.ttf", arrayBufferToBase64(bold));
  doc.addFont("BeVietnamPro-Regular.ttf", "BeVietnamPro", "normal");
  doc.addFont("BeVietnamPro-Bold.ttf", "BeVietnamPro", "bold");
}

export default function FamilyBookExport({ persons, relationships, familyName }: Props) {
  const t = useTranslations("familyBookExport");
  const locale = useLocale();
  const resolvedFamilyName = familyName ?? t("defaultFamilyName");
  const [loading, setLoading] = useState(false);
  const [traditionalLoading, setTraditionalLoading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [rootPersonId, setRootPersonId] = useState<string>("");
  const [maxDepth, setMaxDepth] = useState<number>(99);

  const handleExport = async () => {
    setLoading(true);
    try {
      const { default: jsPDF } = await import("jspdf");

      // Filter persons by branch if a root is selected
      let filteredPersons = persons;
      if (rootPersonId) {
        const subtreeIds = getSubtreeIds(rootPersonId, relationships, maxDepth);
        filteredPersons = persons.filter((p) => subtreeIds.has(p.id));
      } else if (maxDepth < 99) {
        // Only depth limit, no root — filter by generation
        const rootGen = Math.min(...persons.map((p) => p.generation ?? 0).filter(Boolean));
        filteredPersons = persons.filter((p) => (p.generation ?? rootGen) <= rootGen + maxDepth);
      }

      const filteredRelationships = relationships.filter(
        (r) =>
          filteredPersons.some((p) => p.id === r.person_a) &&
          filteredPersons.some((p) => p.id === r.person_b),
      );

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      await registerVietnameseFonts(doc);
      doc.setFont("BeVietnamPro", "normal");
      const pageW = 210;
      const pageH = 297;
      const margin = 20;
      const contentW = pageW - margin * 2;
      let y = 0;

      // ── Cover page ────────────────────────────────────────────────────
      doc.setFillColor(245, 240, 230);
      doc.rect(0, 0, pageW, pageH, "F");

      // Decorative border
      doc.setDrawColor(180, 140, 80);
      doc.setLineWidth(0.8);
      doc.rect(10, 10, pageW - 20, pageH - 20);
      doc.setLineWidth(0.3);
      doc.rect(13, 13, pageW - 26, pageH - 26);

      // Title
      doc.setFont("BeVietnamPro", "bold");
      doc.setFontSize(28);
      doc.setTextColor(100, 70, 20);
      doc.text(resolvedFamilyName, pageW / 2, 80, { align: "center" });

      doc.setFontSize(14);
      doc.setFont("BeVietnamPro", "normal");
      doc.setTextColor(120, 90, 40);
      doc.text(t("familyProfile"), pageW / 2, 96, { align: "center" });

      // Stats summary on cover
      const totalLiving = filteredPersons.filter((p) => !p.is_deceased).length;
      const totalDeceased = filteredPersons.filter((p) => p.is_deceased).length;
      const generations = new Set(filteredPersons.map((p) => p.generation).filter(Boolean));

      doc.setFontSize(11);
      doc.setTextColor(80, 60, 30);
      const stats = [
        t("totalMembers", { count: filteredPersons.length }),
        t("livingAndDeceased", { living: totalLiving, deceased: totalDeceased }),
        t("generationTotal", { count: generations.size }),
        t("relationshipTotal", { count: filteredRelationships.length }),
      ];
      stats.forEach((line, i) => {
        doc.text(line, pageW / 2, 140 + i * 10, { align: "center" });
      });

      doc.setFontSize(10);
      doc.setTextColor(140, 110, 60);
      doc.text(t("exportedOn", { date: new Date().toLocaleDateString(locale) }), pageW / 2, pageH - 30, { align: "center" });
      doc.text(t("createdBy"), pageW / 2, pageH - 22, { align: "center" });

      // ── Family statistics page ────────────────────────────────────────
      doc.addPage();
      doc.setFillColor(180, 140, 80);
      doc.rect(margin, 15, contentW, 8, "F");
      doc.setFont("BeVietnamPro", "bold");
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text(t("statsTitle"), margin + 4, 21);

      const statsRows: Array<[string, string]> = [
        [t("totalMembers"), String(filteredPersons.length)],
        [t("maleCount"), String(filteredPersons.filter((p) => p.gender === "male").length)],
        [t("femaleCount"), String(filteredPersons.filter((p) => p.gender === "female").length)],
        [t("marriedCount"), String(filteredRelationships.filter((r) => r.type === "marriage" || r.type === "spouse").length)],
        [t("deceasedCount"), String(filteredPersons.filter((p) => p.is_deceased).length)],
        [t("livingCount"), String(filteredPersons.filter((p) => !p.is_deceased).length)],
        [t("generationTotal"), String(generations.size)],
        [t("relationshipTotal"), String(filteredRelationships.length)],
      ];
      doc.setFont("BeVietnamPro", "normal");
      doc.setFontSize(10);
      let sy = 40;
      statsRows.forEach(([label, value], i) => {
        if (i % 2 === 0) {
          doc.setFillColor(252, 249, 244);
          doc.rect(margin, sy - 4, contentW, 9, "F");
        }
        doc.setTextColor(80, 60, 30);
        doc.text(label, margin + 4, sy);
        doc.setFont("BeVietnamPro", "bold");
        doc.text(value, pageW - margin - 4, sy, { align: "right" });
        doc.setFont("BeVietnamPro", "normal");
        sy += 10;
      });

      // Generation distribution bar
      const genMap2 = new Map<number, number>();
      filteredPersons.forEach((p) => {
        if (p.generation != null) {
          genMap2.set(p.generation, (genMap2.get(p.generation) ?? 0) + 1);
        }
      });
      const genDist = Array.from(genMap2.entries()).sort((a, b) => a[0] - b[0]);
      if (genDist.length > 0) {
        sy += 8;
        doc.setFont("BeVietnamPro", "bold");
        doc.setFontSize(11);
        doc.setTextColor(100, 70, 20);
        doc.text(t("generationDistribution"), margin + 4, sy);
        sy += 8;
        const maxCount = Math.max(...genDist.map(([, count]) => count), 1);
        genDist.forEach(([gen, count]) => {
          if (sy > pageH - 20) {
            doc.addPage();
            sy = 30;
          }
          doc.setFont("BeVietnamPro", "normal");
          doc.setFontSize(9);
          doc.setTextColor(40, 30, 10);
          doc.text(`${t("generation")} ${gen}: ${count}`, margin + 4, sy);
          const barW = (count / maxCount) * (contentW - 60);
          doc.setFillColor(214, 158, 46);
          doc.roundedRect(margin + 60, sy - 3, Math.max(2, barW), 5, 1, 1, "F");
          sy += 9;
        });
      }

      // ── Member list pages ─────────────────────────────────────────────
      doc.addPage();

      // Group members by generation
      const byGeneration = new Map<number, Person[]>();
      const noGen: Person[] = [];
      filteredPersons.forEach((p) => {
        if (p.generation != null) {
          const arr = byGeneration.get(p.generation) ?? [];
          arr.push(p);
          byGeneration.set(p.generation, arr);
        } else {
          noGen.push(p);
        }
      });
      const sortedGens = Array.from(byGeneration.keys()).sort((a, b) => a - b);
      if (noGen.length > 0) sortedGens.push(-1);

      const addPageHeader = (title: string) => {
        doc.setFillColor(180, 140, 80);
        doc.rect(margin, 15, contentW, 8, "F");
        doc.setFont("BeVietnamPro", "bold");
        doc.setFontSize(11);
        doc.setTextColor(255, 255, 255);
        doc.text(title, margin + 4, 21);
        return 30;
      };

      const addTableHeader = (yPos: number) => {
        doc.setFillColor(245, 235, 210);
        doc.rect(margin, yPos - 4, contentW, 7, "F");
        doc.setFont("BeVietnamPro", "bold");
        doc.setFontSize(8);
        doc.setTextColor(80, 60, 20);
        doc.text(t("memberName"), margin + 2, yPos);
        doc.text(t("birthYear"), margin + 70, yPos);
        doc.text(t("gender"), margin + 95, yPos);
        doc.text(t("status"), margin + 120, yPos);
        doc.text(t("generation"), margin + 155, yPos);
        return yPos + 5;
      };

      y = addPageHeader(t("memberListByGeneration"));
      y = addTableHeader(y);

      let rowIndex = 0;
      for (const gen of sortedGens) {
        const members = gen === -1 ? noGen : (byGeneration.get(gen) ?? []);
        if (members.length === 0) continue;

        // Section header
        if (y > pageH - 40) {
          doc.addPage();
          y = addPageHeader(t("memberListByGenerationContinued"));
          y = addTableHeader(y);
          rowIndex = 0;
        }

        doc.setFillColor(235, 220, 190);
        doc.rect(margin, y - 3, contentW, 6, "F");
        doc.setFont("BeVietnamPro", "bold");
        doc.setFontSize(9);
        doc.setTextColor(100, 70, 20);
        const genLabel = gen === -1
          ? t("unknownGeneration")
          : t("generationMemberCount", { generation: gen, count: members.length });
        doc.text(genLabel, margin + 2, y + 1);
        y += 8;

        // Member rows
        for (const p of members.sort((a, b) => (a.birth_year ?? 9999) - (b.birth_year ?? 9999))) {
          if (y > pageH - 25) {
            doc.addPage();
            y = addPageHeader(t("memberListContinued"));
            y = addTableHeader(y);
            rowIndex = 0;
          }

          if (rowIndex % 2 === 0) {
            doc.setFillColor(252, 249, 244);
            doc.rect(margin, y - 3.5, contentW, 6.5, "F");
          }

          doc.setFont("BeVietnamPro", "normal");
          doc.setFontSize(8);
          doc.setTextColor(40, 30, 10);

          // Truncate long names
          const nameStr = p.full_name.length > 28 ? p.full_name.slice(0, 27) + "…" : p.full_name;
          doc.text(nameStr, margin + 2, y);
          doc.text(p.birth_year?.toString() ?? "—", margin + 70, y);
          doc.text(p.gender === "male" ? t("male") : p.gender === "female" ? t("female") : "—", margin + 95, y);
          doc.text(p.is_deceased ? t("deceased") : t("living"), margin + 120, y);
          doc.text(p.generation?.toString() ?? "—", margin + 155, y);

          y += 6.5;
          rowIndex++;
        }
        y += 2;
      }

      // ── Stats page ────────────────────────────────────────────────────
      doc.addPage();
      doc.setFillColor(245, 240, 230);
      doc.rect(0, 0, pageW, pageH, "F");

      doc.setFillColor(180, 140, 80);
      doc.rect(margin, 15, contentW, 8, "F");
      doc.setFont("BeVietnamPro", "bold");
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text(t("summaryStatistics"), margin + 4, 21);

      y = 38;
      const statBirthYears = filteredPersons
        .map((p) => p.birth_year)
        .filter((y): y is number => typeof y === "number" && y > 0);
      const statItems = [
        [t("totalMembersLabel"), String(filteredPersons.length)],
        [t("living"), String(totalLiving)],
        [t("deceased"), String(totalDeceased)],
        [t("generationTotalLabel"), String(generations.size)],
        [t("relationshipTotalLabel"), String(filteredRelationships.length)],
        [t("earliestBirthYear"), statBirthYears.length > 0 ? String(Math.min(...statBirthYears)) : "—"],
        [t("latestBirthYear"), statBirthYears.length > 0 ? String(Math.max(...statBirthYears)) : "—"],
      ];

      statItems.forEach(([label, value], i) => {
        if (i % 2 === 0) {
          doc.setFillColor(245, 235, 210);
          doc.rect(margin, y - 4, contentW, 9, "F");
        }
        doc.setFont("BeVietnamPro", "normal");
        doc.setFontSize(10);
        doc.setTextColor(60, 40, 10);
        doc.text(label, margin + 4, y);
        doc.setFont("BeVietnamPro", "bold");
        doc.setTextColor(120, 80, 20);
        doc.text(value, margin + 130, y);
        y += 11;
      });

      // Page numbers
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont("BeVietnamPro", "normal");
        doc.setFontSize(8);
        doc.setTextColor(160, 140, 100);
        doc.text(t("pageNumber", { current: i, total: totalPages }), pageW - margin, pageH - 8, { align: "right" });
      }

      doc.save(`gia-pha-${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (err) {
      console.error("PDF export error:", err);
      alert(t("pdfFailed"));
    } finally {
      setLoading(false);
    }
  };

  /**
   * B2: Traditional Gia Phả PDF — delegates to server-side route
   * /api/v1/export/traditional which fetches data + renders the tree.
   */
  const handleTraditionalExport = async () => {
    setTraditionalLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("familyName", resolvedFamilyName);
      if (rootPersonId) params.set("rootId", rootPersonId);

      const res = await customFetch(`/api/v1/export/traditional?${params.toString()}`, {
        method: "GET",
        headers: { Accept: "application/pdf" },
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `so-do-gia-pha-${new Date().toISOString().split("T")[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Traditional PDF export error:", err);
      alert(err instanceof Error ? err.message : t("traditionalPdfFailed"));
    } finally {
      setTraditionalLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Settings panel */}
      <div>
        <button
          type="button"
          onClick={() => setShowConfig(!showConfig)}
          className="flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800 transition-colors"
        >
          <GearSix weight="duotone" className="size-3.5" />
          <span>{t("options")}</span>
          {showConfig ? <CaretUp weight="duotone" className="size-3" /> : <CaretDown weight="duotone" className="size-3" />}
        </button>

        {showConfig && (
          <div className="mt-2 p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                {t("exportFromRoot")}
              </label>
              <select
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none"
                value={rootPersonId}
                onChange={(e) => setRootPersonId(e.target.value)}
              >
                <option value="">{t("allFamily")}</option>
                {persons
                  .slice()
                  .sort((a, b) => (a.generation ?? 99) - (b.generation ?? 99) || a.full_name.localeCompare(b.full_name))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}{p.generation ? ` (${t("generationAbbreviation", { generation: p.generation })})` : ""}
                      {p.birth_year ? ` — ${p.birth_year}` : ""}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                {t("generationCount")}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                className="w-28 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none"
                value={maxDepth === 99 ? "" : maxDepth}
                placeholder={t("unlimited")}
                onChange={(e) => setMaxDepth(e.target.value ? parseInt(e.target.value) : 99)}
              />
            </div>
          </div>
        )}
      </div>

      <button
        onClick={handleExport}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-medium transition-colors shadow-sm w-fit"
        title={t("memberListPdfTitle")}
      >
        {loading ? (
          <CircleNotch className="size-4 animate-spin" />
        ) : (
          <>
            <BookOpenText weight="duotone" className="size-4" />
            <Download className="size-3" />
          </>
        )}
        <span>{loading ? t("exporting") : t("exportPdf")}</span>
      </button>

      <button
        onClick={handleTraditionalExport}
        disabled={traditionalLoading}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-stone-700 hover:bg-stone-800 disabled:opacity-50 text-white text-sm font-medium transition-colors shadow-sm w-fit"
        title={t("traditionalTreePdfTitle")}
      >
        {traditionalLoading ? (
          <CircleNotch className="size-4 animate-spin" />
        ) : (
          <>
            <TreeEvergreen weight="duotone" className="size-4" />
            <Download className="size-3" />
          </>
        )}
        <span>{traditionalLoading ? t("exporting") : t("exportTraditionalTree")}</span>
      </button>
    </div>
  );
}
