import { getTranslations } from "next-intl/server";

/** An error for the person, in their language, from a server action or API route. */
export async function actionError(key: string, values?: Record<string, string | number>): Promise<string> {
  const t = await getTranslations("actionErrors");
  return t(key, values);
}
