"use client";

import { useState, useEffect } from "react";
import { solarToLunar, lunarToSolar } from "@/lib/calendar/lunar";

export interface DateValue {
  solar: { year: number | null; month: number | null; day: number | null };
  lunar: { year: number | null; month: number | null; day: number | null; isLeapMonth: boolean };
}

interface DateInputProps {
  label: string;
  value: DateValue;
  onChange: (value: DateValue) => void;
}

type Mode = "solar" | "lunar";

function tryConvertSolarToLunar(solar: DateValue["solar"]): DateValue["lunar"] {
  const { year, month, day } = solar;
  if (year === null || month === null || day === null) {
    return { year: null, month: null, day: null, isLeapMonth: false };
  }
  try {
    const lunar = solarToLunar({ year, month, day });
    return { year: lunar.year, month: lunar.month, day: lunar.day, isLeapMonth: lunar.isLeapMonth };
  } catch {
    return { year: null, month: null, day: null, isLeapMonth: false };
  }
}

function tryConvertLunarToSolar(lunar: DateValue["lunar"]): DateValue["solar"] {
  const { year, month, day, isLeapMonth } = lunar;
  if (year === null || month === null || day === null) {
    return { year: null, month: null, day: null };
  }
  try {
    const solar = lunarToSolar({ year, month, day, isLeapMonth });
    return { year: solar.year, month: solar.month, day: solar.day };
  } catch {
    return { year: null, month: null, day: null };
  }
}

function parseIntOrNull(raw: string): number | null {
  const n = parseInt(raw, 10);
  return isNaN(n) ? null : n;
}

export default function DateInput({ label, value, onChange }: DateInputProps) {
  const [mode, setMode] = useState<Mode>("solar");

  useEffect(() => {
    if (mode === "solar") {
      const lunar = tryConvertSolarToLunar(value.solar);
      onChange({ ...value, lunar });
    } else {
      const solar = tryConvertLunarToSolar(value.lunar);
      onChange({ ...value, solar });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  function handleSolarChange(field: "day" | "month" | "year", raw: string) {
    const updated = { ...value.solar, [field]: parseIntOrNull(raw) };
    const lunar = tryConvertSolarToLunar(updated);
    onChange({ solar: updated, lunar });
  }

  function handleLunarChange(field: "day" | "month" | "year", raw: string) {
    const updated = { ...value.lunar, [field]: parseIntOrNull(raw) as any };
    const solar = tryConvertLunarToSolar(updated as any);
    onChange({ solar, lunar: updated });
  }

  function handleLeapMonthToggle(checked: boolean) {
    const updated = { ...value.lunar, isLeapMonth: checked };
    const solar = tryConvertLunarToSolar(updated);
    onChange({ solar, lunar: updated });
  }

  let ganZhiYearLabel: string | null = null;
  try {
    if (mode === "solar" && value.solar.year) {
      const lunar = solarToLunar({ year: value.solar.year, month: value.solar.month ?? 6, day: value.solar.day ?? 15 });
      ganZhiYearLabel = lunar.ganZhiYear;
    } else if (mode === "lunar" && value.lunar.year) {
      const solar = lunarToSolar({ year: value.lunar.year, month: value.lunar.month ?? 6, day: value.lunar.day ?? 15, isLeapMonth: false });
      const lunar = solarToLunar(solar);
      ganZhiYearLabel = lunar.ganZhiYear;
    }
  } catch {
    ganZhiYearLabel = null;
  }

  const inputClass = "w-20 rounded border border-stone-300 bg-white px-2 py-1 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500";
  const readOnlyClass = "w-20 rounded border border-stone-200 bg-stone-100 px-2 py-1 text-sm text-stone-400 cursor-not-allowed";
  const activeBtnClass = "px-3 py-1 text-xs font-medium rounded bg-amber-600 text-white";
  const inactiveBtnClass = "px-3 py-1 text-xs font-medium rounded bg-stone-200 text-stone-600 hover:bg-stone-300 transition-colors";

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-stone-700">{label}</span>

      <div className="flex gap-1">
        <button type="button" onClick={() => setMode("solar")} className={mode === "solar" ? activeBtnClass : inactiveBtnClass}>
          Dương lịch
        </button>
        <button type="button" onClick={() => setMode("lunar")} className={mode === "lunar" ? activeBtnClass : inactiveBtnClass}>
          Âm lịch
        </button>
      </div>

      {mode === "solar" ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Ngày</label>
              <input type="number" min={1} max={31} placeholder="DD" value={value.solar.day ?? ""}
                onChange={(e) => handleSolarChange("day", e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Tháng</label>
              <input type="number" min={1} max={12} placeholder="MM" value={value.solar.month ?? ""}
                onChange={(e) => handleSolarChange("month", e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Năm</label>
              <input type="number" min={1} max={9999} placeholder="YYYY" value={value.solar.year ?? ""}
                onChange={(e) => handleSolarChange("year", e.target.value)}
                className="w-24 rounded border border-stone-300 bg-white px-2 py-1 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
            </div>
          </div>
          {ganZhiYearLabel && <p className="text-xs text-stone-400">Năm {ganZhiYearLabel}</p>}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-stone-400 w-16">Âm lịch:</span>
            <input readOnly tabIndex={-1} value={value.lunar.day ?? ""} className={readOnlyClass} aria-label="Ngày âm lịch (chỉ đọc)" />
            <input readOnly tabIndex={-1} value={value.lunar.month ?? ""} className={readOnlyClass} aria-label="Tháng âm lịch (chỉ đọc)" />
            <input readOnly tabIndex={-1} value={value.lunar.year ?? ""}
              className="w-24 rounded border border-stone-200 bg-stone-100 px-2 py-1 text-sm text-stone-400 cursor-not-allowed"
              aria-label="Năm âm lịch (chỉ đọc)" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Ngày</label>
              <input type="number" min={1} max={30} placeholder="DD" value={value.lunar.day ?? ""}
                onChange={(e) => handleLunarChange("day", e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Tháng</label>
              <input type="number" min={1} max={12} placeholder="MM" value={value.lunar.month ?? ""}
                onChange={(e) => handleLunarChange("month", e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Năm</label>
              <input type="number" min={1} max={9999} placeholder="YYYY" value={value.lunar.year ?? ""}
                onChange={(e) => handleLunarChange("year", e.target.value)}
                className="w-24 rounded border border-stone-300 bg-white px-2 py-1 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-stone-600 select-none">
            <input type="checkbox" checked={value.lunar.isLeapMonth}
              onChange={(e) => handleLeapMonthToggle(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 text-amber-600 focus:ring-amber-500" />
            Tháng nhuận
          </label>
          {ganZhiYearLabel && <p className="text-xs text-stone-400">Năm {ganZhiYearLabel}</p>}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-stone-400 w-16">Dương lịch:</span>
            <input readOnly tabIndex={-1} value={value.solar.day ?? ""} className={readOnlyClass} aria-label="Ngày dương lịch (chỉ đọc)" />
            <input readOnly tabIndex={-1} value={value.solar.month ?? ""} className={readOnlyClass} aria-label="Tháng dương lịch (chỉ đọc)" />
            <input readOnly tabIndex={-1} value={value.solar.year ?? ""}
              className="w-24 rounded border border-stone-200 bg-stone-100 px-2 py-1 text-sm text-stone-400 cursor-not-allowed"
              aria-label="Năm dương lịch (chỉ đọc)" />
          </div>
        </div>
      )}
    </div>
  );
}
