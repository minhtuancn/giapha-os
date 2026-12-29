import { translate, useLocale as currentLocale, useTranslations as translatorFor } from "./next-intl";

export const getTranslations = async (options?: string | { locale?: "vi" | "en" | "zh"; namespace?: string }) =>
  typeof options === "object" && options.locale
    ? (key: string, values?: Record<string, string | number>) => translate(options.namespace ?? "", key, values, options.locale)
    : translatorFor(typeof options === "string" ? options : options?.namespace);

export const getLocale = async () => currentLocale();
