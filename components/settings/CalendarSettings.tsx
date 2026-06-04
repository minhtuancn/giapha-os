"use client";

interface CalendarSettingsProps {
  defaultView: 'solar' | 'lunar' | 'both_primary_solar' | 'both_primary_lunar';
  lunarEnabled: boolean;
  lunarRegion: 'VN' | 'CN';
  onChange: (field: string, value: any) => void;
}

export default function CalendarSettings({
  defaultView, lunarEnabled, lunarRegion, onChange,
}: CalendarSettingsProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Hiển thị Âm lịch</label>
        <button
          type="button"
          onClick={() => onChange('lunar_enabled', !lunarEnabled)}
          className={`relative w-11 h-6 rounded-full transition-colors ${
            lunarEnabled ? 'bg-amber-500' : 'bg-stone-300'
          }`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
            lunarEnabled ? 'translate-x-5' : ''
          }`} />
        </button>
      </div>

      {lunarEnabled && (
        <>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Chế độ hiển thị ngày</label>
            <select
              value={defaultView}
              onChange={(e) => onChange('default_view', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
            >
              <option value="solar">Chỉ Dương lịch</option>
              <option value="lunar">Chỉ Âm lịch</option>
              <option value="both_primary_solar">Cả hai (Dương chính, Âm phụ)</option>
              <option value="both_primary_lunar">Cả hai (Âm chính, Dương phụ)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Khu vực Âm lịch</label>
            <select
              value={lunarRegion}
              onChange={(e) => onChange('lunar_region', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
            >
              <option value="VN">Việt Nam (UTC+7)</option>
              <option value="CN">Trung Quốc (UTC+8)</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}