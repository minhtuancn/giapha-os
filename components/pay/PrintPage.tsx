"use client";

import { Printer } from "@phosphor-icons/react";

export default function PrintPage({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn no-print min-h-11 gap-2">
      <Printer className="size-5" aria-hidden="true" />
      {label}
    </button>
  );
}
