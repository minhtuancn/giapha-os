"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import { useTheme } from "@/components/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { layoutTree3D } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";

const FamilyTreeScene = dynamic(() => import("./FamilyTreeScene"), { ssr: false, loading: SceneLoading });

/** An invented family: name, gender, born, died, parent, spouse. */
const SAMPLE: Array<[name: string, gender: "male" | "female", born: number, died: number | null, parent?: number, spouse?: number]> = [
  ["Nguyễn Văn Tổ", "male", 1902, 1978],
  ["Trần Thị Sen", "female", 1906, 1985, undefined, 0],
  ["Nguyễn Văn Đức", "male", 1928, 2001, 0],
  ["Nguyễn Thị Hòa", "female", 1932, 2015, 0],
  ["Nguyễn Văn Phúc", "male", 1936, null, 0],
  ["Lê Thị Mai", "female", 1931, 2010, undefined, 2],
  ["Nguyễn Minh Quang", "male", 1955, null, 2],
  ["Nguyễn Thị Lan", "female", 1958, null, 2],
  ["Nguyễn Hữu Nghĩa", "male", 1962, null, 4],
  ["Nguyễn Thị Hạnh", "female", 1966, null, 4],
  ["Nguyễn Đức Anh", "male", 1984, null, 6],
  ["Nguyễn Thu Hà", "female", 1988, null, 6],
  ["Nguyễn Bảo Long", "male", 1992, null, 8],
];

function sampleLayout() {
  const persons = new Map(
    SAMPLE.map(([full_name, gender, birth_year, death_year], index) => [
      String(index),
      { id: String(index), full_name, gender, birth_year, death_year, is_deceased: death_year !== null } as Person,
    ]),
  );
  const relationships = SAMPLE.flatMap(([, , , , parent, spouse], index) => {
    const other = parent ?? spouse;
    if (other === undefined) return [];
    const type = parent === undefined ? "marriage" : "biological_child";
    return [{ id: String(index), type, person_a: String(other), person_b: String(index) } as Relationship];
  });
  return layoutTree3D(persons.get("0")!, persons, relationships);
}

const nothing = () => {};

export default function DemoTree3D() {
  const t = useTranslations("tree3d");
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const layout = useMemo(() => sampleLayout(), []);
  const generationLabel = useCallback((depth: number) => t("generation", { number: depth + 1 }), [t]);

  return (
    <SceneFrame>
      <FamilyTreeScene
        layout={layout}
        selectedId={null}
        onSelect={nothing}
        resetKey={0}
        spinning
        night={theme === "dark"}
        reducedMotion={reducedMotion}
        generationLabel={generationLabel}
        decorative
      />
    </SceneFrame>
  );
}
