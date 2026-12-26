import { useLocale as currentLocale, useTranslations as translatorFor } from "./next-intl";

export const getTranslations = async (options?: string | { namespace?: string }) =>
  translatorFor(typeof options === "string" ? options : options?.namespace);

export const getLocale = async () => currentLocale();
