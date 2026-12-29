"use client";

import { CloudRain, CloudSnow, CloudSun, CloudFog, Lightning, Sun, MapPin } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { WeatherResult } from "@/lib/weather/provider";
import { weatherIconKey } from "@/lib/weather/provider";

interface WeatherCardProps {
  lat: number;
  lon: number;
  locationLabel?: string;
}

function ConditionIcon({ code, className }: { code: number; className?: string }) {
  const key = weatherIconKey(code);
  switch (key) {
    case "sun": return <Sun weight="duotone" className={className ?? "size-5"} />;
    case "cloud": return <CloudSun weight="duotone" className={className ?? "size-5"} />;
    case "rain": return <CloudRain weight="duotone" className={className ?? "size-5"} />;
    case "storm": return <Lightning weight="duotone" className={className ?? "size-5"} />;
    case "snow": return <CloudSnow weight="duotone" className={className ?? "size-5"} />;
    case "fog": return <CloudFog weight="duotone" className={className ?? "size-5"} />;
  }
}

/**
 * WeatherCard — current conditions + 3-day forecast.
 * Data comes from the pluggable weather provider (lib/weather/provider.ts).
 * Falls back gracefully when the service is unavailable.
 */
export default function WeatherCard({ lat, lon, locationLabel }: WeatherCardProps) {
  const t = useTranslations("dashboardHome");
  const [weather, setWeather] = useState<WeatherResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { fetchWeather } = await import("@/lib/weather/provider");
        const result = await fetchWeather({ lat, lon });
        if (!cancelled) setWeather(result);
      } catch {
        if (!cancelled) setWeather({ now: null, daily: [], error: "weatherUnavailable" });
      }
    })();
    return () => { cancelled = true; };
  }, [lat, lon]);

  if (!weather) {
    return (
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm animate-pulse">
        <div className="h-4 w-24 bg-stone-200 dark:bg-stone-700 rounded mb-3" />
        <div className="h-10 w-10 bg-stone-200 dark:bg-stone-700 rounded-xl" />
      </div>
    );
  }

  if (weather.error || !weather.now) {
    return (
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-1 flex items-center gap-2">
          <CloudSun weight="duotone" className="size-4 text-teal-500" /> {t("weather")}
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400">{t("weatherUnavailable")}</p>
      </div>
    );
  }

  const weekday = (iso: string) =>
    new Date(iso + "T00:00:00").toLocaleDateString("vi-VN", { weekday: "short" });

  return (
    <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-3 flex items-center gap-2">
        <CloudSun weight="duotone" className="size-4 text-teal-500" /> {t("weather")}
      </p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-300">
            <ConditionIcon code={weather.now.conditionCode} className="size-7" />
          </div>
          <div>
            <p className="text-3xl font-bold text-stone-800 dark:text-stone-100">{weather.now.temperatureC}°C</p>
            {locationLabel && (
              <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1 mt-0.5">
                <MapPin weight="duotone" className="size-3" /> {locationLabel}
              </p>
            )}
          </div>
        </div>
        <div className="text-right text-xs text-stone-500 dark:text-stone-400 space-y-0.5">
          {weather.now.humidity != null && <p>{t("humidity")}: {weather.now.humidity}%</p>}
          {weather.now.windSpeedKmh != null && <p>{t("wind")}: {weather.now.windSpeedKmh} km/h</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {weather.daily.map((d) => (
          <div key={d.date} className="rounded-xl bg-stone-50 dark:bg-stone-700/40 border border-stone-200/60 dark:border-stone-600/50 p-2 text-center">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase">{weekday(d.date)}</p>
            <div className="flex justify-center my-1">
              <ConditionIcon code={d.conditionCode} className="size-4 text-teal-600 dark:text-teal-300" />
            </div>
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">{d.maxC}° / {d.minC}°</p>
          </div>
        ))}
      </div>
    </div>
  );
}
