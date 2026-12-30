import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import zh from "@/messages/zh.json";

type Locale = "vi" | "en" | "zh";

const messagesByLocale = { en, vi, zh };

let currentLocale: Locale = "vi";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function translate(namespace: string, key: string, values?: Record<string, string | number>, locale: Locale = currentLocale): string {
  let value: unknown = messagesByLocale[locale];
  for (const segment of [...namespace.split(".").filter(Boolean), ...key.split(".")]) {
    if (!isRecord(value)) return `${namespace}.${key}`;
    value = value[segment];
  }
  if (typeof value !== "string") return `${namespace}.${key}`;
  return Object.entries(values ?? {}).reduce(
    (result, [name, replacement]) => result.replace(`{${name}}`, String(replacement)),
    value,
  );
}

export function __setLocaleForTest(locale: Locale): void {
  currentLocale = locale;
}

export function useLocale(): Locale {
  return currentLocale;
}

export function useTranslations(namespace = ""): (key: string, values?: Record<string, string | number>) => string {
  return (key, values) => translate(namespace, key, values);
}

export function useFormatter() {
  return { relativeTime: (at: Date) => at.toISOString().slice(0, 10), number: String };
}

export function useNow() {
  return new Date();
}

export function createTranslator({ locale, namespace }: { locale: Locale; namespace: string }) {
  return (key: string, values?: Record<string, string | number>) => translate(namespace, key, values, locale);
}
