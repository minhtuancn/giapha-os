"use client";

import { Person, Relationship } from "@/types";
import {ShareFat} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useDashboard } from "./DashboardContext";
import { MindmapContextData, MindmapNode } from "./MindmapNode";
import MindmapToolbar from "./MindmapToolbar";

import { buildAdjacencyLists } from "@/utils/treeHelpers";

interface MindmapTreeProps {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
  canEdit?: boolean;
}

export default function MindmapTree({
  personsMap,
  relationships,
  roots,
  canEdit,
}: MindmapTreeProps) {
  const t = useTranslations("tree");
  const { showAvatar, setMemberModalId } = useDashboard();
  const [hideRes, setHideRes] = useState(false);
  const [hideDau, setHideDau] = useState(false);
  const [hideMales, setHideMales] = useState(false);
  const [hideFemales, setHideFemales] = useState(false);
  const [expandSignal, setExpandSignal] = useState<{
    type: "expand" | "collapse";
    ts: number;
  } | null>(null);
  const [genFrom, setGenFrom] = useState<number | null>(null);
  const [genTo, setGenTo] = useState<number | null>(null);

  const ctx: MindmapContextData = useMemo(() => {
    const adj = buildAdjacencyLists(relationships, personsMap);

    return {
      personsMap,
      relationships,
      adj,
      hideRes,
      hideDau,
      hideMales,
      hideFemales,
      showAvatar,
      genFrom,
      genTo,
      expandSignal,
      setMemberModalId,
    };
  }, [
    personsMap,
    relationships,
    hideRes,
    hideDau,
    hideMales,
    hideFemales,
    showAvatar,
    genFrom,
    genTo,
    expandSignal,
    setMemberModalId,
  ]);

  if (roots.length === 0) {
    return (
      <div className="p-12 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-stone-100 dark:bg-stone-700 mb-4">
          <ShareFat weight="duotone" className="size-8 text-stone-300" />
        </div>
        <p className="text-stone-500 dark:text-stone-400 font-medium tracking-wide">
          {t("empty")}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative p-4 sm:p-6 lg:p-8 flex justify-start lg:justify-center overflow-auto">
      <MindmapToolbar
        hideRes={hideRes}
        setHideRes={setHideRes}
        hideDau={hideDau}
        setHideDau={setHideDau}
        hideMales={hideMales}
        setHideMales={setHideMales}
        hideFemales={hideFemales}
        setHideFemales={setHideFemales}
        genFrom={genFrom}
        setGenFrom={setGenFrom}
        genTo={genTo}
        setGenTo={setGenTo}
        setExpandSignal={setExpandSignal}
        canEdit={canEdit}
      />

      {/* Root Container */}
      <div
        id="export-container"
        className="font-sans min-w-max pb-20 p-10 px-0 sm:px-8"
      >
        {roots.map((root, index) => (
          <MindmapNode
            key={root.id}
            personId={root.id}
            level={0}
            isLast={index === roots.length - 1}
            ctx={ctx}
          />
        ))}
      </div>
    </div>
  );
}
