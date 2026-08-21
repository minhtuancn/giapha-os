/**
 * Weather provider abstraction (M2).
 * Default provider: Open-Meteo — free, no API key required. Super-admin can
 * later swap in another provider (WeatherAPI, OpenWeather...) behind this
 * interface without touching the UI.
 */

export interface WeatherPoint {
  lat: number;
  lon: number;
}

export interface WeatherNow {
  temperatureC: number;
  feelsLikeC?: number;
  conditionCode: number;
  humidity?: number;
  windSpeedKmh?: number;
  locationLabel?: string;
}

export interface WeatherDaily {
  date: string;
  maxC: number;
  minC: number;
  conditionCode: number;
  precipitationMm?: number;
}

export interface WeatherResult {
  now: WeatherNow | null;
  daily: WeatherDaily[];
  error?: string;
}

/** Map Open-Meteo WMO weather codes to a small icon set. */
export function weatherIconKey(code: number): "sun" | "cloud" | "rain" | "storm" | "snow" | "fog" {
  if (code === 0) return "sun";
  if (code <= 3) return "cloud";
  if (code <= 48) return "fog";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "rain";
  if (code <= 86) return "snow";
  if (code <= 99) return "storm";
  return "cloud";
}

/**
 * Fetch current + 3-day forecast from Open-Meteo.
 * Uses latitude/longitude from the user profile or falls back to Hanoi.
 */
export async function fetchWeather(point: WeatherPoint): Promise<WeatherResult> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&timezone=Asia%2FHo_Chi_Minh&forecast_days=3`;
    const res = await fetch(url, { next: { revalidate: 900 } });
    if (!res.ok) return { now: null, daily: [], error: "weatherUnavailable" };
    const data = (await res.json()) as any;
    const current = data.current;
    const daily = data.daily;
    if (!current || !daily) return { now: null, daily: [], error: "weatherUnavailable" };
    const now: WeatherNow = {
      temperatureC: Math.round(current.temperature_2m),
      feelsLikeC: current.apparent_temperature != null ? Math.round(current.apparent_temperature) : undefined,
      conditionCode: current.weather_code,
      humidity: current.relative_humidity_2m,
      windSpeedKmh: current.wind_speed_10m,
    };
    const days: WeatherDaily[] = (daily.time ?? []).map((date: string, i: number) => ({
      date,
      maxC: Math.round(daily.temperature_2m_max?.[i] ?? 0),
      minC: Math.round(daily.temperature_2m_min?.[i] ?? 0),
      conditionCode: daily.weather_code?.[i] ?? 0,
      precipitationMm: daily.precipitation_sum?.[i] ?? 0,
    }));
    return { now, daily: days };
  } catch {
    return { now: null, daily: [], error: "weatherUnavailable" };
  }
}
