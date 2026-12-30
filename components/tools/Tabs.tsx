"use client";

import { type KeyboardEvent, type ReactNode, useId, useState } from "react";

/** Parts of one tool; the arrow keys move between them. Hidden parts are not built until they are opened. */
export default function Tabs({ label, tabs, first }: { label: string; tabs: Array<{ key: string; name: string; panel: ReactNode }>; first?: string }) {
  const id = useId();
  const [open, setOpen] = useState(first ?? tabs[0].key);
  const shown = tabs.find(({ key }) => key === open) ?? tabs[0];
  const turn = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = tabs[(tabs.indexOf(shown) + step + tabs.length) % tabs.length].key;
    setOpen(next);
    document.getElementById(`${id}${next}`)?.focus();
  };
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label={label} onKeyDown={turn} className="flex gap-1 overflow-x-auto rounded-xl bg-stone-200 p-1 dark:bg-stone-800">
        {tabs.map(({ key, name }) => (
          <button
            key={key}
            id={`${id}${key}`}
            type="button"
            role="tab"
            aria-selected={key === shown.key}
            aria-controls={`${id}panel`}
            tabIndex={key === shown.key ? 0 : -1}
            onClick={() => setOpen(key)}
            className="min-h-11 shrink-0 grow rounded-lg px-4 text-base font-semibold text-stone-700 aria-selected:bg-white aria-selected:text-teal-800 aria-selected:shadow-sm dark:text-stone-200 dark:aria-selected:bg-stone-950 dark:aria-selected:text-teal-200"
          >
            {name}
          </button>
        ))}
      </div>
      <div id={`${id}panel`} role="tabpanel" aria-labelledby={`${id}${shown.key}`} className="space-y-6">{shown.panel}</div>
    </div>
  );
}
