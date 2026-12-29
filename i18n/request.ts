import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { resolveLocale } from "./routing";

export default getRequestConfig(async ({ locale: asked }) => {
  // A bot answers in the language of the writer, who has no cookie.
  const locale = resolveLocale(asked ?? (await cookies()).get("NEXT_LOCALE")?.value);

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
