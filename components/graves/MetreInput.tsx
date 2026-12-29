"use client";

import { useState } from "react";

interface MetreInputProps {
  label: string;
  value: number | null;
  /** Shown while nothing is entered. */
  usual: number;
  min: number;
  max: number;
  onChange: (value: number | null) => void;
  unit?: string;
  step?: number;
}

/** A measure that may be left to the design. What is typed counts once it is within bounds. */
export default function MetreInput({ label, value, usual, min, max, onChange, unit = "m", step = 0.05 }: MetreInputProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? (value === null ? "" : String(value));
  const number = Number(shown);
  const wrong = shown !== "" && !(number >= min && number <= max);
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
        {label} ({unit})
      </span>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        placeholder={String(Math.round(usual * 100) / 100)}
        value={shown}
        aria-invalid={wrong}
        onChange={(event) => {
          const text = event.target.value;
          setTyped(text);
          if (text === "") onChange(null);
          else if (Number(text) >= min && Number(text) <= max) onChange(Number(text));
        }}
        onBlur={() => setTyped(null)}
        className="input-base min-h-11 w-full text-base"
      />
      <span className={`mt-0.5 block text-xs ${wrong ? "text-rose-700 dark:text-rose-300" : "text-stone-600 dark:text-stone-300"}`}>
        {Math.round(min * 100) / 100} – {Math.round(max * 100) / 100} {unit}
      </span>
    </label>
  );
}
