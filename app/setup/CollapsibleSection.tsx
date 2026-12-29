"use client";

import {CaretDown, CaretUp} from "@phosphor-icons/react"
import { useState } from "react";

interface CollapsibleSectionProps {
  title: string;
  children: React.ReactNode;
}

export default function CollapsibleSection({
  title,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-stone-200 rounded-2xl overflow-hidden dark:border-stone-700">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-4 bg-stone-50 hover:bg-stone-100 transition-colors text-left dark:bg-stone-800/60 dark:hover:bg-stone-700"
      >
        <span className="font-semibold text-stone-700 text-sm dark:text-stone-200">{title}</span>
        {open ? (
          <CaretUp weight="bold" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" />
        ) : (
          <CaretDown weight="bold" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" />
        )}
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}
